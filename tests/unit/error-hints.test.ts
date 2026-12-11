import { describe, expect, it } from "vitest";
import { errorHint } from "../../src/ui/error-hints.ts";

describe("errorHint", () => {
  it.each([
    ["SyntaxError", "parenthèses"],
    ["IndentationError", "quatre espaces"],
    ["NameError", "« hero »"],
    ["TypeError", "type"],
    ["ValueError", "valeur"],
    ["ZeroDivisionError", "divisé par zéro"],
    ["IndexError", "premier indice"],
    ["ImportError", "module"],
    ["AttributeError", "propriété"],
    ["KeyboardInterrupt", "interrompu"],
    ["MemoryError", "mémoire"],
  ])("localizes %s and names the line", (type, phrase) => {
    const hint = errorHint({ type, message: "name 'hero' isn't defined", line: 4, traceback: "" });
    expect(hint).toContain("ligne 4");
    expect(hint).toContain(phrase);
  });

  it("uses a readable fallback when the error has no line or name", () => {
    expect(errorHint({ type: "NameError", message: "", line: null, traceback: "" })).toContain("ce nom");
    const unknown = errorHint({ type: "toString", message: "", line: null, traceback: "" });
    expect(unknown).toContain("Dans ton code");
    expect(unknown).toContain("détail");
  });
});
