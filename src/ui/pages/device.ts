import transferArt from "../art/transfer.svg";
import { element, link } from "../dom.ts";
import { exportButtons, type Program } from "../program.ts";
import { routes } from "../router.ts";
import { attachSnippets } from "../snippets.ts";
import { strings } from "../strings.ts";

let queuedExample: string | undefined;

export function takeDeviceSnippet() {
  const code = queuedExample;
  queuedExample = undefined;
  return code;
}

function transferCard(program: Program | undefined) {
  const card = element("aside", "transfer-card");
  card.setAttribute("aria-label", strings.deviceFile);
  const art = element("img", "transfer-art");
  art.src = transferArt;
  art.alt = "";
  card.append(art);
  if (!program?.code.trim()) {
    card.append(
      element("h2", "", strings.deviceFile),
      element("p", "", strings.deviceStart),
      program ? link(strings.returnToEditor, program.origin, "button") : link(strings.viewCourse, routes.course, "button"),
    );
    return card;
  }
  const feedback = element("p", "editor-feedback");
  feedback.setAttribute("role", "status");
  const actions = element("div", "transfer-actions");
  actions.append(...exportButtons(() => program, feedback));
  const preview = element("details", "transfer-preview");
  const code = element("pre", "", program.code);
  code.tabIndex = 0;
  preview.append(element("summary", "", strings.deviceCode), code);
  const label = program.label ? `${strings.deviceProgram} · ${program.label}` : strings.deviceProgram;
  card.append(
    element("p", "file-label", label),
    element("h2", "", program.title),
    element("code", "file-name", program.filename),
    preview, actions, feedback,
    link(strings.returnToEditor, program.origin, "return-to-editor"),
    element("p", "transfer-privacy", strings.devicePrivacy),
  );
  return card;
}

export function devicePage(html: string | undefined, program?: Program) {
  const node = element("article", "transfer");
  const guide = element("div", "markdown transfer-guide");
  if (html) guide.innerHTML = html;
  const header = element("header", "transfer-header");
  header.append(element("h1", "", strings.devicePage));
  if (guide.firstElementChild?.matches("p")) header.append(guide.firstElementChild);
  if (!html) guide.append(element("p", "", strings.pendingPage));
  attachSnippets(guide, (snippet) => {
    queuedExample = snippet;
    window.location.hash = routes.sandbox;
  });
  node.append(header, transferCard(program), guide);
  return { node };
}
