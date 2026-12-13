import type { RenderedLesson } from "virtual:lessons";
import { button, element, link } from "../dom.ts";
import { markProgress } from "../progress.ts";
import { routes } from "../router.ts";
import { strings } from "../strings.ts";
import { attachSnippets, createWorkspace } from "../workspace.ts";

export function lessonPage(lesson: RenderedLesson, lessons: RenderedLesson[]) {
  markProgress(lesson.id, "en-cours");
  const node = element("div", "lesson-page");

  const heading = element("div", "lesson-heading");
  const title = element("div");
  title.append(
    element("p", "lesson-position", strings.lessonPosition(lesson.order, lessons.length)),
    element("h1", "", lesson.title),
  );
  const index = lessons.indexOf(lesson);
  const previous = lessons[index - 1];
  const next = lessons[index + 1];
  const navigation = element("nav", "lesson-nav");
  navigation.setAttribute("aria-label", strings.course);
  navigation.append(link(strings.backToCourse, routes.course, "back-to-course"));
  if (previous) navigation.append(link(strings.previous, routes.lesson(previous.id), "button button-small"));
  if (next) navigation.append(link(strings.next, routes.lesson(next.id), "button button-small"));
  heading.append(title, navigation);

  const prose = element("article", "lesson-prose");
  const body = element("div", "markdown");
  body.innerHTML = lesson.bodyHtml;
  const challenge = element("section", "challenge");
  const statement = element("div", "markdown");
  statement.innerHTML = lesson.defiHtml;
  const result = element("p", "check-result");
  result.setAttribute("role", "status");
  const controls = element("div", "challenge-actions");

  function succeed() {
    markProgress(lesson.id, "reussie");
    result.className = "check-result check-success";
    result.replaceChildren(element("span", "success-stamp", strings.success));
  }

  const workspace = createWorkspace({
    id: lesson.id,
    starter: lesson.starter,
    onCheck(passed, message) {
      if (passed) succeed();
      else {
        result.className = "check-result check-failed";
        result.textContent = message || strings.retry;
      }
      if (matchMedia("(max-width: 899px)").matches) {
        const bounds = challenge.getBoundingClientRect();
        if (bounds.top < window.innerHeight && bounds.bottom > 0) {
          result.scrollIntoView({ block: "nearest" });
        }
      }
    },
  });
  const primary = lesson.check === undefined
    ? button(strings.complete, succeed, "button button-primary")
    : button(strings.verify, () => {
      result.className = "check-result";
      result.textContent = "";
      workspace.execute(lesson.check);
    }, "button button-primary");
  controls.append(primary, button(strings.showSolution, () => workspace.loadSolution(lesson.solution), "text-button"));
  challenge.append(element("h2", "", strings.challenge), statement, controls, result);
  prose.append(body, challenge);
  attachSnippets(prose, workspace.trySnippet);

  const layout = element("div", "workspace lesson-workspace");
  const wide = matchMedia("(min-width: 1280px)");
  const medium = matchMedia("(min-width: 900px)");
  function orderColumns() {
    const { editorPane, machinePane } = workspace;
    const order = wide.matches ? [prose, editorPane, machinePane]
      : medium.matches ? [prose, machinePane, editorPane] : [machinePane, editorPane, prose];
    const focused = document.activeElement;
    for (const panel of order) layout.append(panel);
    if (focused instanceof HTMLElement && layout.contains(focused)) focused.focus({ preventScroll: true });
  }
  orderColumns();
  wide.addEventListener("change", orderColumns);
  medium.addEventListener("change", orderColumns);
  node.append(heading, layout);
  return {
    node,
    dispose() {
      wide.removeEventListener("change", orderColumns);
      medium.removeEventListener("change", orderColumns);
      workspace.dispose();
    },
  };
}
