import { createRuntime } from "../runtime/index.ts";
import { createCalculator } from "./calculator.ts";
import { createConsole } from "./console.ts";
import { button, element } from "./dom.ts";
import { createEditor } from "./editor.ts";
import { errorHint, withIndentationHint } from "./error-hints.ts";
import { savedCode, saveCode } from "./progress.ts";
import { strings } from "./strings.ts";

interface WorkspaceOptions {
  id: string;
  starter: string;
  onCheck?: (passed: boolean, message: string) => void;
}

export function createWorkspace({ id, starter, onCheck }: WorkspaceOptions) {
  const result = createRuntime();
  const runtime = result.ok ? result.value : undefined;
  const calculator = createCalculator(result);
  const console = createConsole();
  const editorPane = element("section", "editor-pane");
  editorPane.setAttribute("aria-label", strings.editor);
  const editorKeys = element("p", "visually-hidden", strings.editorKeys);
  editorKeys.id = "editor-keys";
  const editorMount = element("div", "editor-mount");
  const editor = createEditor(editorMount, savedCode(id, starter), (code) => saveCode(id, code));
  const machinePane = element("div", "machine-pane");
  machinePane.append(calculator.node, console.node);
  const feedback = element("p", "editor-feedback");
  feedback.setAttribute("role", "status");

  const runButton = button(strings.run, () => execute(undefined, true), "button button-primary");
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
    if (window.confirm(strings.confirmReset)) editor.replace(starter);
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
  editorPane.append(toolbar, editorKeys, editorMount, fileActions, feedback);

  let running: { code: string; checking: boolean } | undefined;
  const unsubscribe = runtime?.on((event) => {
    switch (event.kind) {
      case "output": console.append(event.text); break;
      case "error": {
        if (event.error.type === "SystemExit") break;
        const info = running ? withIndentationHint(event.error, running.code) : event.error;
        if (info.type !== "LoadError" && running?.code === editor.code) editor.highlight(info.line, !running.checking);
        console.error(info);
        if (running?.checking) onCheck?.(false, errorHint(info));
        break;
      }
      case "check": onCheck?.(event.passed, event.message); break;
      case "exit":
        running = undefined;
        stopButton.setAttribute("aria-disabled", "true");
        break;
    }
  });

  function execute(check?: string, focusScreen = false) {
    if (!result.ok) {
      const message = result.error === "not-isolated" ? strings.runtimeUnavailable : strings.unavailable[result.error][0];
      console.clear();
      console.append(message);
      if (check !== undefined) onCheck?.(false, message);
      return;
    }
    const runtime = result.value;
    if (focusScreen) calculator.focus();
    runtime.stop();
    editor.highlight(null);
    console.clear();
    calculator.sweep();
    stopButton.setAttribute("aria-disabled", "false");
    const code = editor.code;
    running = { code, checking: check !== undefined };
    runtime.run(code, check === undefined ? undefined : { check });
  }

  const listeners = new AbortController();
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || (!event.ctrlKey && !event.metaKey) || event.altKey || event.shiftKey) return;
    event.preventDefault();
    if (!event.repeat) execute();
  }, { capture: true, signal: listeners.signal });

  return {
    editorPane,
    machinePane,
    execute,
    loadSolution(solution: string) {
      if (window.confirm(strings.confirmSolution)) editor.replace(solution);
    },
    trySnippet(code: string) {
      if (code === editor.code || editor.code === starter || window.confirm(strings.confirmSnippet)) {
        editor.replace(code);
      }
    },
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
  content.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return;
    const snippet = event.target.closest<HTMLButtonElement>("button[data-snippet]");
    if (snippet?.dataset.snippet !== undefined) trySnippet(snippet.dataset.snippet);
  });
}
