import { indentWithTab } from "@codemirror/commands";
import { python } from "@codemirror/lang-python";
import { indentUnit, syntaxHighlighting } from "@codemirror/language";
import { EditorState, StateEffect, StateField } from "@codemirror/state";
import { Decoration, EditorView, keymap, lineNumbers, placeholder, type DecorationSet } from "@codemirror/view";
import { minimalSetup } from "codemirror";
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
        "aria-label": strings.editor, "aria-placeholder": strings.emptyEditor, "aria-describedby": "editor-keys",
        spellcheck: "false", autocapitalize: "off",
      }),
      errorHighlight,
      EditorView.updateListener.of((update) => {
        if (update.docChanged) changed(update.state.doc.toString());
      }),
    ],
  });
  const view = new EditorView({ parent, state: state(code) });
  return {
    get code() { return view.state.doc.toString(); },
    focus() { view.focus(); },
    // Undo must stay within the current draft. Never undo a return to the pupil's code.
    open(source: string) {
      view.setState(state(source));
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
