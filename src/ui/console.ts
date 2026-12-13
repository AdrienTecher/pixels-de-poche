import type { PyErrorInfo } from "../runtime/index.ts";
import { element } from "./dom.ts";
import { errorHint } from "./error-hints.ts";
import { strings } from "./strings.ts";

export function createConsole() {
  const node = element("section", "console");
  node.setAttribute("aria-label", strings.console);
  const log = element("div", "console-log");
  log.setAttribute("role", "log");
  log.setAttribute("aria-label", strings.console);
  log.setAttribute("aria-live", "polite");
  const empty = element("p", "console-empty", strings.consoleEmpty);
  const output = element("pre");
  node.append(element("h2", "panel-title", strings.console), log);
  log.append(empty);

  let tail = "";
  let scheduled = 0;
  // Bound a single unterminated line as well as a stream of short lines.
  const characterLimit = 64 * 1024;
  function render() {
    scheduled = 0;
    const follow = log.scrollHeight - log.clientHeight - log.scrollTop < 8;
    if (output.parentNode !== log) {
      empty.remove();
      log.tabIndex = 0;
      log.prepend(output);
    }
    output.textContent = tail;
    if (follow) log.scrollTop = log.scrollHeight;
  }

  return {
    node,
    clear() {
      cancelAnimationFrame(scheduled);
      scheduled = 0;
      tail = "";
      output.textContent = "";
      log.removeAttribute("tabindex");
      log.replaceChildren(empty);
    },
    append(text: string) {
      tail = (tail + text).slice(-characterLimit);
      const lines = tail.split("\n");
      const keep = tail.endsWith("\n") ? 401 : 400;
      if (lines.length > keep) tail = lines.slice(-keep).join("\n");
      if (!scheduled) scheduled = requestAnimationFrame(render);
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
