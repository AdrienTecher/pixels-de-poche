import { button, element } from "./dom.ts";
import { strings } from "./strings.ts";

export function attachSnippets(content: HTMLElement, trySnippet: (code: string) => void) {
  for (const [index, snippet] of content.querySelectorAll<HTMLElement>(".code-example").entries()) {
    const pre = snippet.querySelector("pre");
    const load = snippet.querySelector("button");
    if (!pre || !load) continue;
    // Long lines and folded examples can scroll in both directions.
    pre.id = `python-${index}`;
    pre.tabIndex = 0;
    pre.setAttribute("role", "group");
    pre.setAttribute("aria-label", strings.pythonExample(index + 1));
    const tools = element("div", "snippet-tools");
    tools.append(load);
    if ((pre.textContent?.split("\n").length ?? 0) > 18) {
      pre.classList.add("folded-code");
      const toggle = button(strings.expandCode, () => {
        const folded = pre.classList.toggle("folded-code");
        toggle.textContent = folded ? strings.expandCode : strings.collapseCode;
        toggle.setAttribute("aria-expanded", String(!folded));
      }, "text-button");
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-controls", pre.id);
      tools.append(toggle);
    }
    snippet.prepend(tools);
    load.addEventListener("click", () => trySnippet(pre.textContent ?? ""));
  }
}
