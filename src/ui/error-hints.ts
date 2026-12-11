import type { PyErrorInfo } from "../runtime/index.ts";
import { strings } from "./strings.ts";

function indentation(text: string) {
  let column = 0;
  for (const char of text) {
    if (char === " ") column += 1;
    else if (char === "\t") column += 8 - column % 8;
    else break;
  }
  return column;
}

export function withIndentationHint(error: PyErrorInfo, code: string): PyErrorInfo {
  if (error.type !== "SyntaxError" || error.message !== "invalid syntax" || error.line === null) return error;
  const lines = code.split("\n");
  // MicroPython can point at the block opener or the line that should start its body.
  for (const opener of [error.line - 2, error.line - 1]) {
    const header = lines[opener];
    const body = lines[opener + 1];
    if (header?.trimEnd().endsWith(":") && body?.trim() && !body.trimStart().startsWith("#")
      && indentation(body) <= indentation(header)) {
      return { ...error, type: "IndentationError", line: opener + 2 };
    }
  }
  return error;
}

export function errorHint({ type, message, line }: PyErrorInfo): string {
  if (type === "LoadError") return strings.reloadForUpdate;
  if (type === "SyntaxError") {
    if (/f[- ]?strings?/i.test(message)) return strings.noFStrings;
    if (message.includes(":=")) return strings.noWalrus;
  }
  const lead = line === null ? strings.atUnknownLine : strings.atLine(line);
  const { hints } = strings;
  if (type === "NameError") {
    const name = /['"]([^'"]+)['"]/.exec(message)?.[1];
    return `${lead} ${hints.NameError(name)}`;
  }
  const hint = Object.hasOwn(hints, type) ? hints[type as keyof typeof hints] : hints.unknown;
  return `${lead} ${typeof hint === "string" ? hint : hints.unknown}`;
}
