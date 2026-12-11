import type { PyErrorInfo } from "./contract.ts";

const TRACEBACK = /^Traceback \(most recent call last\):\r?\n/;
const FRAME = /^  File "([^"]+)", line (\d+)(?:, in [^\r\n]+)?\r?\n/;
const EXCEPTION = /^([\w.]+)(?:: ?([\s\S]*))?$/;

export function parsePythonError(traceback: string): PyErrorInfo {
  let detail = traceback.replace(TRACEBACK, "");
  let line: number | null = null;
  let frame: RegExpExecArray | null;
  while ((frame = FRAME.exec(detail)) !== null) {
    if (frame[1] === "<stdin>") line = Number(frame[2]);
    detail = detail.slice(frame[0].length);
  }

  detail = detail.replace(/\r?\n$/, "");
  const exception = EXCEPTION.exec(detail);
  return {
    type: exception?.[1] ?? "RuntimeError",
    message: exception ? (exception[2] ?? "") : detail,
    line,
    traceback,
  };
}

export function runtimeError(error: unknown): PyErrorInfo {
  const message = error instanceof Error ? error.message : String(error);
  if (error instanceof Error && error.name === "PythonError") return parsePythonError(message);
  return { type: "RuntimeError", message, line: null, traceback: message };
}

export function loadError(error: unknown): PyErrorInfo {
  return { ...runtimeError(error), type: "LoadError", line: null };
}
