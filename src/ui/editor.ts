import { indentLess, indentMore, indentWithTab, redo, redoDepth, undo, undoDepth } from "@codemirror/commands";
import { python } from "@codemirror/lang-python";
import { indentUnit, syntaxHighlighting } from "@codemirror/language";
import { EditorState, StateEffect, StateField } from "@codemirror/state";
import { Decoration, EditorView, keymap, lineNumbers, placeholder, type Command, type DecorationSet } from "@codemirror/view";
import { minimalSetup } from "codemirror";
import { button, element } from "./dom.ts";
import { pythonHighlight } from "./highlight.ts";
import { strings } from "./strings.ts";

const errorLine = StateEffect.define<number | null>();

const errorHighlight = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(value, transaction) {
    if (transaction.docChanged) value = Decoration.none;
    for (const effect of transaction.effects) {
      if (!effect.is(errorLine)) continue;
      const line = effect.value;
      value = line !== null && line >= 1 && line <= transaction.state.doc.lines
        ? Decoration.set([Decoration.line({ class: "cm-error-line" }).range(transaction.state.doc.line(line).from)])
        : Decoration.none;
    }
    return value;
  },
  provide: (field) => EditorView.decorations.from(field),
});

export function createEditor(parent: HTMLElement, code: string, changed: (source: string) => void) {
  // Phone keyboards rarely offer Tab. Use the same commands as the keyboard
  // so indentation covers the whole selection and stays in the draft history.
  const tools = element("div", "touch-edit");
  tools.setAttribute("role", "group");
  tools.setAttribute("aria-label", strings.editTools);
  function tool(label: string, command: Command, turn?: "undo" | "redo") {
    const control = button(label, () => {
      if (control.getAttribute("aria-disabled") === "true") return;
      command(view);
      view.focus();
    }, "button");
    if (turn) {
      control.title = label;
      control.setAttribute("aria-label", label);
      control.classList.add(turn);
      control.innerHTML = `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor"
        stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
        <path d="M7 3 2 8l5 5M3 8h9a5 5 0 0 1 5 5v3"/></svg>`;
    }
    // Keep the selection and the soft keyboard when tapping a command.
    control.addEventListener("pointerdown", (event) => event.preventDefault());
    tools.append(control);
    return control;
  }
  tool(strings.outdent, indentLess);
  tool(strings.indent, indentMore);
  const undoButton = tool(strings.undoEdit, undo, "undo");
  const redoButton = tool(strings.redoEdit, redo, "redo");
  function historyButtons(state: EditorState) {
    undoButton.setAttribute("aria-disabled", String(!undoDepth(state)));
    redoButton.setAttribute("aria-disabled", String(!redoDepth(state)));
  }
  const state = (doc: string) => EditorState.create({
    doc,
    extensions: [
      minimalSetup,
      lineNumbers(),
      placeholder(strings.emptyEditor),
      EditorView.lineWrapping,
      python(),
      syntaxHighlighting(pythonHighlight),
      indentUnit.of("    "),
      keymap.of([indentWithTab]),
      EditorState.tabSize.of(4),
      EditorView.contentAttributes.of({
        tabindex: "0",
        "aria-label": strings.editor, "aria-placeholder": strings.emptyEditor, "aria-describedby": "editor-keys",
        spellcheck: "false", autocapitalize: "off", autocorrect: "off",
      }),
      errorHighlight,
      EditorView.updateListener.of((update) => {
        if (update.docChanged) {
          historyButtons(update.state);
          changed(update.state.doc.toString());
        }
      }),
    ],
  });
  const view = new EditorView({ parent, state: state(code) });
  historyButtons(view.state);
  return {
    tools,
    get code() { return view.state.doc.toString(); },
    focus() { view.focus(); },
    // Undo must stay within the current draft. Never undo a return to the pupil's code.
    open(source: string) {
      view.setState(state(source));
      historyButtons(view.state);
      view.focus();
    },
    replace(source: string) {
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: source },
        selection: { anchor: 0 },
        effects: EditorView.scrollIntoView(0),
      });
      view.focus();
    },
    highlight(line: number | null, scroll = true) {
      const effects: StateEffect<unknown>[] = [errorLine.of(line)];
      if (scroll && line !== null && line >= 1 && line <= view.state.doc.lines) {
        effects.push(EditorView.scrollIntoView(view.state.doc.line(line).from));
      }
      view.dispatch({ effects });
    },
    dispose() { view.destroy(); },
  };
}
