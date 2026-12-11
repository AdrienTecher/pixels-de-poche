import type { PyErrorInfo } from "../runtime/index.ts";
import { element } from "./dom.ts";
import { errorHint } from "./error-hints.ts";
import { strings } from "./strings.ts";

export function createConsole() {
  const node = element("section", "console");
  node.setAttribute("aria-label", strings.console);
  const log = element("div", "console-log");
  log.setAttribute("role", "log");
  log.setAttribute("aria-live", "polite");
  const empty = element("p", "console-empty", strings.consoleEmpty);
  const output = element("pre");
  node.append(element("h2", "panel-title", strings.console), log);
  log.append(empty);

  return {
    node,
    clear() {
      output.textContent = "";
      log.replaceChildren(empty);
    },
    append(text: string) {
      const followOutput = log.scrollHeight - log.clientHeight - log.scrollTop < 8;
      if (!output.isConnected) log.replaceChildren(output);
      output.append(text);
      if (followOutput) log.scrollTop = log.scrollHeight;
    },
    error(info: PyErrorInfo) {
      empty.remove();
      const raw = element("details");
      raw.append(element("summary", "", strings.traceback), element("pre", "", info.traceback));
      log.append(element("p", "error-hint", errorHint(info)), raw);
      log.scrollTop = log.scrollHeight;
    },
  };
}
