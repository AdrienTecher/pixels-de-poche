import type { PyErrorInfo } from "../runtime/index.ts";
import { strings } from "./strings.ts";

export function errorHint({ type, message, line }: PyErrorInfo): string {
  const lead = line === null ? strings.atUnknownLine : strings.atLine(line);
  const { hints } = strings;
  if (type === "NameError") {
    const name = /['"]([^'"]+)['"]/.exec(message)?.[1];
    return `${lead} ${hints.NameError(name)}`;
  }
  const hint = Object.hasOwn(hints, type) ? hints[type as keyof typeof hints] : hints.unknown;
  return `${lead} ${typeof hint === "string" ? hint : hints.unknown}`;
}
