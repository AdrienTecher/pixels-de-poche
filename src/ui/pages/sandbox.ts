import { element } from "../dom.ts";
import { strings } from "../strings.ts";
import { createWorkspace } from "../workspace.ts";
import { takeDeviceSnippet } from "./device.ts";

export function sandboxPage() {
  const node = element("div", "sandbox-page");
  const layout = element("div", "workspace sandbox-workspace");
  const workspace = createWorkspace({ id: "bac-a-sable", starter: "" });
  const wide = matchMedia("(min-width: 900px)");
  function orderColumns() {
    const { editorPane, machinePane } = workspace;
    const focused = document.activeElement;
    layout.append(...(wide.matches ? [editorPane, machinePane] : [machinePane, editorPane]));
    if (focused instanceof HTMLElement && layout.contains(focused)) focused.focus({ preventScroll: true });
  }
  orderColumns();
  wide.addEventListener("change", orderColumns);
  node.append(element("h1", "", strings.sandbox), layout);
  const snippet = takeDeviceSnippet();
  if (snippet !== undefined) queueMicrotask(() => workspace.trySnippet(snippet));
  return {
    node,
    dispose() {
      wide.removeEventListener("change", orderColumns);
      workspace.dispose();
    },
  };
}
