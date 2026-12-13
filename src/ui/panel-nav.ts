import { button, element } from "./dom.ts";
import { strings } from "./strings.ts";

interface Target {
  label: string;
  node: HTMLElement;
  focus?: () => void;
}

/** Jump within a single page. Hash changes would dispose the running program. */
export function createPanelNav(targets: Target[]) {
  const node = element("nav", "panel-nav");
  node.setAttribute("aria-label", strings.workspaceNav);
  const links = targets.map((target, i) => {
    const { node: panel, focus, label } = target;
    panel.id = `atelier-${i}`;
    panel.tabIndex = -1;
    const jump = button(label, () => {
      if (focus) focus();
      else panel.focus({ preventScroll: true });
      panel.scrollIntoView({ block: "start" });
    }, "panel-jump");
    jump.setAttribute("aria-controls", panel.id);
    return jump;
  });
  node.append(...links);
  const events = new AbortController();
  const options = { signal: events.signal, passive: true };
  let scheduled = 0;
  let active: number | undefined;
  function refresh() {
    scheduled = 0;
    if (!node.offsetHeight) return;
    // A run or a verdict can scroll the new panel into view from below.
    // Use the middle of the readable area so a sliver of the previous
    // panel above the calculator never takes its label.
    const line = (node.getBoundingClientRect().bottom + innerHeight) / 2;
    let next = 0;
    if (window.scrollY + innerHeight >= document.documentElement.scrollHeight - 2) {
      next = targets.length - 1;
    } else {
      targets.forEach((target, i) => {
        if (target.node.getBoundingClientRect().top <= line) next = i;
      });
    }
    if (next === active) return;
    if (active !== undefined) links[active]?.removeAttribute("aria-current");
    active = next;
    links[next]?.setAttribute("aria-current", "location");
  }
  function schedule() {
    if (!scheduled) scheduled = requestAnimationFrame(refresh);
  }
  window.addEventListener("scroll", schedule, options);
  window.addEventListener("resize", schedule, options);
  schedule();
  return {
    node,
    dispose() {
      cancelAnimationFrame(scheduled);
      events.abort();
    },
  };
}
