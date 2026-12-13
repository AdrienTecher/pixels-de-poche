import { createRuntime } from "../runtime/index.ts";
import { createCalculator } from "./calculator.ts";
import { createConsole } from "./console.ts";
import { button, element } from "./dom.ts";
import { createEditor } from "./editor.ts";
import { errorHint, withIndentationHint } from "./error-hints.ts";
import { savedCode, savedTrial, saveCode, saveTrial, type Trial } from "./progress.ts";
import { strings } from "./strings.ts";

interface WorkspaceOptions {
  id: string;
  starter: string;
  onCheck?: (passed: boolean, message: string) => void;
  onEdit?: () => void;
}

export function createWorkspace({ id, starter, onCheck, onEdit }: WorkspaceOptions) {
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
  function reportSave(saved: boolean) {
    warning.textContent = saved ? "" : strings.unsaved;
  }
  let running: { code: string; checking: boolean; model: boolean } | undefined;
  let trial = savedTrial(id);
  const editor = createEditor(editorMount, trial?.code ?? savedCode(id, starter), (code) => {
    if (running?.checking) runtime?.stop();
    feedback.textContent = "";
    onEdit?.();
    if (trial) {
      trial = { ...trial, code, edited: true };
      reportSave(saveTrial(id, trial));
    } else {
      reportSave(saveCode(id, code));
    }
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
  const download = button(strings.download, () => {
    const file = new Blob([editor.code], { type: "text/x-python;charset=utf-8" });
    const url = URL.createObjectURL(file);
    const anchor = element("a");
    anchor.href = url;
    anchor.download = `pdp_${id.replaceAll("-", "_")}.py`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, "button button-small");
  const copy = button(strings.copy, () => {
    void copyCode();
  }, "button button-small");
  async function copyCode() {
    try {
      await navigator.clipboard.writeText(editor.code);
      feedback.textContent = strings.copied;
    } catch {
      feedback.textContent = strings.copyFailed;
    }
  }
  fileActions.append(download, copy, reset);
  const trialBar = element("div", "trial-bar");
  const trialName = element("strong");
  const back = button(strings.backToDraft, () => {
    if (!trial?.edited || window.confirm(strings.discardTrial)) openDraft(undefined);
  }, "button button-small");
  const keep = button(strings.keepTrial, () => {
    if (!trial || !window.confirm(strings.replaceDraft)) return;
    reportSave(saveCode(id, trial.code));
    trial = undefined;
    saveTrial(id, undefined);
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
  editorPane.append(toolbar, trialBar, editorKeys, editorMount, fileActions, feedback, warning);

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
    reportSave(saveTrial(id, next));
    updateTrialBar();
    editor.open(next?.code ?? savedCode(id, starter));
    onEdit?.();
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
      if (!window.confirm(kind === "drawing" ? strings.confirmDrawing : strings.confirmSnippet)) return false;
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
    machinePane.scrollIntoView({ block: "nearest" });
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
    if (event.target instanceof Element && event.target.closest("dialog[open]")) return;
    event.preventDefault();
    if (!event.repeat) execute();
  }, { capture: true, signal: listeners.signal });

  return {
    editorPane,
    machinePane,
    verify(check: string) { execute({ check }); },
    stop() { runtime?.stop(); },
    showModel(model: string) { execute({ focusScreen: true, model }); },
    focusEditor() { editor.focus(); },
    focusScreen,
    loadSolution(solution: string) { tryCode(solution, "solution"); },
    trySnippet(code: string) { tryCode(code, "example"); },
    tryDrawing(code: string) { return tryCode(code, "drawing"); },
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

export function attachSnippets(content: HTMLElement, trySnippet: (code: string) => void) {
  for (const snippet of content.querySelectorAll<HTMLElement>(".code-example")) {
    const pre = snippet.querySelector("pre");
    const load = snippet.querySelector("button");
    if (!pre || !load) continue;
    const tools = element("div", "snippet-tools");
    tools.append(load);
    if ((pre.textContent?.split("\n").length ?? 0) > 18) {
      pre.classList.add("folded-code");
      const toggle = button(strings.expandCode, () => {
        const folded = pre.classList.toggle("folded-code");
        toggle.textContent = folded ? strings.expandCode : strings.collapseCode;
        toggle.setAttribute("aria-expanded", String(!folded));
      }, "text-button");
      toggle.setAttribute("aria-expanded", "false");
      tools.append(toggle);
    }
    snippet.prepend(tools);
  }
  content.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return;
    const snippet = event.target.closest<HTMLButtonElement>("button[data-snippet]");
    if (snippet?.dataset.snippet !== undefined) trySnippet(snippet.dataset.snippet);
  });
}
