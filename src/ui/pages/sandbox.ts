import type { CatalogEntry } from "virtual:catalog";
import { coverFor, projects } from "../arcade.ts";
import lighthouseArt from "../demo-frame.png";
import lighthouse from "../demo.py?raw";
import { button, element } from "../dom.ts";
import { createDrawingStudio } from "../drawing-studio.ts";
import { createFilePicker } from "../open-file.ts";
import { createPanelNav } from "../panel-nav.ts";
import { routes } from "../router.ts";
import { strings } from "../strings.ts";
import { createWorkspace } from "../workspace.ts";
import { takeDeviceSnippet } from "./device.ts";
import "../styles/sandbox.css";

function examples(lessons: CatalogEntry[], load: (code: string) => void) {
  const shelf = element("div", "example-shelf");
  shelf.setAttribute("role", "group");
  shelf.setAttribute("aria-label", strings.exampleList);
  function example(title: string, cover: string, code: string) {
    const card = button(title, () => load(code), "example-cover");
    const art = element("img");
    art.alt = "";
    art.src = cover;
    card.prepend(art);
    shelf.append(card);
  }
  example(strings.lighthouse, lighthouseArt, lighthouse);
  for (const project of projects(lessons)) {
    example(project.game.title, coverFor(project) ?? "", project.game.code);
  }
  return shelf;
}

export function sandboxPage(lessons: CatalogEntry[]) {
  const node = element("div", "sandbox-page");
  const layout = element("div", "workspace sandbox-workspace");
  const workspace = createWorkspace({ id: "bac-a-sable", starter: "" });
  const panelNav = createPanelNav([
    { label: strings.code, node: workspace.editorPane, focus: workspace.focusEditor },
    { label: strings.output, node: workspace.machinePane, focus: workspace.focusScreen },
  ]);
  const heading = element("div", "sandbox-heading");
  const title = element("div");
  title.append(element("h1", "", strings.sandbox), element("p", "", strings.sandboxIntro));
  const studio = createDrawingStudio(workspace);
  const file = createFilePicker(workspace.tryFile);
  const actions = element("div", "sandbox-actions");
  actions.append(studio.open, file.control, file.input);
  heading.append(title, actions);
  layout.append(workspace.editorPane, workspace.machinePane);
  node.append(heading, file.feedback, examples(lessons, workspace.trySnippet), panelNav.node, layout, studio.dialog);
  const snippet = takeDeviceSnippet();
  if (snippet !== undefined) queueMicrotask(() => workspace.trySnippet(snippet));
  return {
    node,
    program: () => workspace.program(strings.sandbox, routes.sandbox),
    dispose() {
      studio.dispose();
      panelNav.dispose();
      workspace.dispose();
    },
  };
}
