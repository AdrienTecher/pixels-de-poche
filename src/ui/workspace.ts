import { createRuntime, type RunEvent } from "../runtime/index.ts";
import { createCalculator } from "./calculator.ts";
import { createConsole } from "./console.ts";
import { button, element } from "./dom.ts";
import { createEditor } from "./editor.ts";
import { savedCode, saveCode } from "./progress.ts";
import { strings } from "./strings.ts";

interface WorkspaceOptions {
  id: string;
  starter: string;
  onCheck?: (event: Extract<RunEvent, { kind: "check" }>) => void;
}

export function createWorkspace({ id, starter, onCheck }: WorkspaceOptions) {
  const result = createRuntime();
  const runtime = result.ok ? result.value : undefined;
  const calculator = createCalculator(result);
  const console = createConsole();
  const editorPane = element("section", "editor-pane");
  editorPane.setAttribute("aria-label", strings.editor);
  const editorMount = element("div", "editor-mount");
  const editor = createEditor(editorMount, savedCode(id, starter), (code) => saveCode(id, code));
  const machinePane = element("div", "machine-pane");
  machinePane.append(calculator.node, console.node);
  const feedback = element("p", "editor-feedback");
  feedback.setAttribute("role", "status");

  const runButton = button(strings.run, () => execute(), "button button-primary");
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
  fileActions.append(reset, download, copy);
  editorPane.append(toolbar, editorMount, fileActions, feedback);

  const unsubscribe = runtime?.on((event) => {
    switch (event.kind) {
      case "output": console.append(event.text); break;
      case "error":
        editor.highlight(event.error.line);
        console.error(event.error);
        break;
      case "check": onCheck?.(event); break;
      case "exit":
        stopButton.setAttribute("aria-disabled", "true");
        break;
    }
  });

  function execute(check?: string) {
    calculator.focus();
    if (!runtime) return;
    runtime.stop();
    editor.highlight(null);
    console.clear();
    calculator.sweep();
    stopButton.setAttribute("aria-disabled", "false");
    runtime.run(editor.code, check === undefined ? undefined : { check });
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
