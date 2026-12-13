import { createRuntime } from "../runtime/index.ts";
import { createCalculator } from "./calculator.ts";
import { createConsole } from "./console.ts";
import { button, element } from "./dom.ts";
import { createEditor } from "./editor.ts";
import { errorHint, withIndentationHint } from "./error-hints.ts";
import { exportButtons, type Program } from "./program.ts";
import { keepTrial, savedCode, savedTrial, saveCode, saveTrial, unsavedCode, type Trial } from "./progress.ts";
import { strings } from "./strings.ts";

interface WorkspaceOptions {
  id: string;
  starter: string;
  onCheck?: (passed: boolean, message: string) => void;
  onChange?: () => void;
}

export function createWorkspace({ id, starter, onCheck, onChange }: WorkspaceOptions) {
  const result = createRuntime();
  const runtime = result.ok ? result.value : undefined;
  const firstPixel = id === "00-bienvenue";
  const calculator = createCalculator(result, { grid: firstPixel });
  const console = createConsole();
  const editorPane = element("section", "editor-pane");
  editorPane.setAttribute("aria-label", strings.editor);
  const editorKeys = element("p", "visually-hidden", strings.editorKeys);
  editorKeys.id = "editor-keys";
  const editorMount = element("div", "editor-mount");
  const warning = element("p", "editor-feedback storage-warning");
  warning.setAttribute("role", "status");
  const feedback = element("p", "editor-feedback");
  feedback.setAttribute("role", "status");
  function reportSave() {
    warning.textContent = unsavedCode(id) ? strings.unsaved : "";
  }
  reportSave();
  let running: { code: string; checking: boolean; model: boolean } | undefined;
  let trial = savedTrial(id);
  const editor = createEditor(editorMount, trial?.code ?? savedCode(id, starter), (code) => {
    if (running?.checking) runtime?.stop();
    feedback.textContent = "";
    onChange?.();
    if (trial) {
      trial = { ...trial, code, edited: true };
      saveTrial(id, trial);
    } else {
      saveCode(id, code);
    }
    reportSave();
  });
  const machinePane = element("div", "machine-pane");
  const modelBar = element("div", "model-bar");
  modelBar.hidden = true;
  modelBar.append(
    element("strong", "", strings.model),
    button(strings.runMine, () => execute({ focusScreen: true }), "button button-small"),
  );
  const drawingTip = element("p", "drawing-tip", strings.drawingTip);
  machinePane.append(modelBar, drawingTip, calculator.node, console.node);

  const runButton = button(strings.run, () => execute({ focusScreen: true }), "button button-primary");
  runButton.setAttribute("aria-keyshortcuts", "Control+Enter Meta+Enter");
  runButton.title = strings.runShortcut;
  const stopButton = button(strings.stop, () => runtime?.stop());
  stopButton.setAttribute("aria-disabled", "true");
  const actions = element("div", "editor-actions");
  actions.append(runButton, stopButton);
  const toolbar = element("div", "editor-toolbar");
  toolbar.append(element("h2", "panel-title", strings.python), actions);
  const fileActions = element("div", "file-actions");
  const reset = button(strings.reset, () => {
    if (!window.confirm(strings.confirmReset)) return;
    clearOutput();
    editor.replace(starter);
  }, "button button-small");
  const script = () => ({ filename: `pdp_${id.replaceAll("-", "_")}.py`, code: editor.code });
  fileActions.append(...exportButtons(script, feedback), reset);
  const trialBar = element("div", "trial-bar");
  const trialName = element("strong");
  const back = button(strings.backToDraft, () => {
    if (!trial?.edited || window.confirm(strings.discardTrial)) openDraft(undefined);
  }, "button button-small");
  const keep = button(strings.keepTrial, () => {
    if (!trial || !window.confirm(strings.replaceDraft)) return;
    if (!keepTrial(id, trial)) {
      feedback.textContent = strings.keepFailed;
      return;
    }
    trial = undefined;
    reportSave();
    updateTrialBar();
    feedback.textContent = strings.kept;
    editor.focus();
  }, "text-button");
  trialBar.append(trialName, back, keep);
  function updateTrialBar() {
    if (trial) trialName.textContent = strings[trial.kind];
    drawingTip.hidden = trial?.kind !== "drawing";
    trialBar.hidden = !trial;
    reset.hidden = !!trial;
  }
  updateTrialBar();
  editorPane.append(toolbar, trialBar, editor.tools, editorKeys, editorMount, fileActions, feedback, warning);

  function clearOutput() {
    runtime?.stop();
    console.clear();
    modelBar.hidden = true;
    calculator.clear();
  }

  function openDraft(next: Trial | undefined) {
    clearOutput();
    feedback.textContent = "";
    trial = next;
    saveTrial(id, next);
    reportSave();
    updateTrialBar();
    editor.open(next?.code ?? savedCode(id, starter));
    onChange?.();
    editorPane.scrollIntoView({ block: "nearest" });
  }

  function tryCode(code: string, kind: Trial["kind"]) {
    if (kind === "solution" && !window.confirm(strings.confirmSolution)) return false;
    if (editor.code === code) {
      editor.focus();
      editorPane.scrollIntoView({ block: "nearest" });
      return true;
    }
    if (trial?.edited && !window.confirm(strings.discardTrial)) return false;
    if (!trial && kind !== "solution" && editor.code !== starter) {
      const prompts = { drawing: strings.confirmDrawing, example: strings.confirmSnippet, file: strings.confirmFile };
      if (!window.confirm(prompts[kind])) return false;
    }
    openDraft({ kind, code, edited: false });
    return true;
  }

  const unsubscribe = runtime?.on((event) => {
    switch (event.kind) {
      case "output": console.append(event.text); break;
      case "error": {
        if (event.error.type === "SystemExit") {
          if (running?.checking) onCheck?.(false, strings.checkStopped);
          break;
        }
        const info = running ? withIndentationHint(event.error, running.code) : event.error;
        if (info.type !== "LoadError" && running?.code === editor.code && !running.model) {
          editor.highlight(info.line, !running.checking);
        }
        console.error(info);
        if (running?.checking) onCheck?.(false, errorHint(info));
        break;
      }
      case "check": onCheck?.(event.passed, event.message); break;
      case "exit":
        if (firstPixel && event.reason === "done" && !running?.checking && running?.code === starter) {
          calculator.centerLoupe();
        }
        if (running?.checking && event.reason === "stopped") onCheck?.(false, strings.checkStopped);
        running = undefined;
        stopButton.setAttribute("aria-disabled", "true");
        break;
    }
  });

  function focusScreen() {
    calculator.focus();
    const compact = matchMedia("(max-width: 899px)").matches;
    machinePane.scrollIntoView({ block: compact ? "start" : "nearest" });
    if (compact) {
      calculator.revealControls();
      // CodeMirror measures the newly generated program on the next frame.
      requestAnimationFrame(() => requestAnimationFrame(() => {
        calculator.revealControls();
      }));
    }
  }

  function execute({ check, focusScreen: show, model }: { check?: string; focusScreen?: boolean; model?: string } = {}) {
    modelBar.hidden = model === undefined;
    if (show) focusScreen();
    if (!result.ok) {
      const message = result.error === "not-isolated" ? strings.runtimeUnavailable : strings.unavailable[result.error][0];
      console.clear();
      console.append(message);
      if (check !== undefined) onCheck?.(false, message);
      return;
    }
    const runtime = result.value;
    runtime.stop();
    if (check === undefined) onChange?.();
    editor.highlight(null);
    console.clear();
    calculator.sweep();
    stopButton.setAttribute("aria-disabled", "false");
    const code = model ?? editor.code;
    running = { code, checking: check !== undefined, model: model !== undefined };
    runtime.run(code, check === undefined ? undefined : { check });
  }

  const listeners = new AbortController();
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || (!event.ctrlKey && !event.metaKey) || event.altKey || event.shiftKey) return;
    if (event.target instanceof Element && event.target.closest("dialog[open], .pixel-picker")) return;
    event.preventDefault();
    if (!event.repeat) execute();
  }, { capture: true, signal: listeners.signal });

  return {
    editorPane,
    machinePane,
    get code() { return editor.code; },
    program(title: string, origin: string): Program {
      return { ...script(), title, origin, label: trial && strings[trial.kind] };
    },
    verify(check: string) { execute({ check }); },
    inspectPixel(x: number, y: number) {
      focusScreen();
      calculator.inspectPixel(x, y);
    },
    stop() { runtime?.stop(); },
    showModel(model: string) { execute({ focusScreen: true, model }); },
    focusEditor() { editor.focus(); },
    focusScreen,
    loadSolution(solution: string) { tryCode(solution, "solution"); },
    trySnippet(code: string) { tryCode(code, "example"); },
    tryDrawing(code: string) { return tryCode(code, "drawing"); },
    tryFile(code: string) {
      if (tryCode(code, "file")) feedback.textContent = strings.readFileFirst;
    },
    run() { execute({ focusScreen: true }); },
    dispose() {
      listeners.abort();
      unsubscribe?.();
      editor.dispose();
      calculator.dispose();
      runtime?.dispose();
    },
  };
}
