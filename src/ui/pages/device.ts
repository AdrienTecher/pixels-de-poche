import { element } from "../dom.ts";
import { routes } from "../router.ts";
import { strings } from "../strings.ts";
import { attachSnippets } from "../workspace.ts";

let queuedExample: string | undefined;

export function takeDeviceSnippet() {
  const code = queuedExample;
  queuedExample = undefined;
  return code;
}

export function devicePage(html: string | undefined) {
  const node = element("article", "device-page markdown");
  if (html) node.innerHTML = html;
  if (!node.querySelector("h1")) node.prepend(element("h1", "", strings.devicePage));
  if (!html) node.append(element("p", "", strings.pendingPage));
  attachSnippets(node, (snippet) => {
    queuedExample = snippet;
    window.location.hash = routes.sandbox;
  });
  return { node };
}
