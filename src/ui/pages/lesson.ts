import type { RenderedLesson } from "virtual:lessons";
import { button, element, link } from "../dom.ts";
import { drawingVerdict } from "../drawing-verdict.ts";
import { createPanelNav } from "../panel-nav.ts";
import { createPrediction } from "../prediction.ts";
import { markProgress, progressFor } from "../progress.ts";
import { routes } from "../router.ts";
import { lessonSprite } from "../sprite.ts";
import { strings } from "../strings.ts";
import { attachSnippets } from "../snippets.ts";
import { createWorkspace } from "../workspace.ts";

export function lessonPage(lesson: RenderedLesson, lessons: RenderedLesson[]) {
  markProgress(lesson.id, "en-cours");
  const node = element("div", "lesson-page");

  const heading = element("div", "lesson-heading");
  const title = element("div");
  const position = element("div", "lesson-meta");
  const completed = element("span", "lesson-done", strings.progress.reussie);
  completed.hidden = progressFor(lesson.id) !== "reussie";
  position.append(element("p", "lesson-position", strings.lessonPosition(lesson.order, lessons.length)), completed);
  title.append(position, element("h1", "", lesson.title));
  const index = lessons.indexOf(lesson);
  const previous = lessons[index - 1];
  const next = lessons[index + 1];
  const navigation = element("nav", "lesson-nav");
  navigation.setAttribute("aria-label", strings.course);
  const back = link("", routes.course, "back-to-course");
  back.setAttribute("aria-label", strings.backToCourse);
  back.append(element("span", "back-full", strings.backToCourse), element("span", "back-short", strings.course));
  navigation.append(back);
  if (previous) navigation.append(link(strings.previous, routes.lesson(previous.id), "button button-small"));
  if (next) navigation.append(link(strings.next, routes.lesson(next.id), "button button-small"));
  const identity = element("div", "lesson-identity");
  identity.append(lessonSprite(lesson.id), title);
  heading.append(identity, navigation);

  const prose = element("article", "lesson-prose");
  const body = element("div", "markdown");
  body.innerHTML = lesson.bodyHtml;
  const prediction = createPrediction(lesson);
  const firstHeading = body.querySelector("h2");
  body.insertBefore(prediction, firstHeading);
  const challenge = element("section", "challenge");
  const jump = button(strings.jumpToChallenge, () => {
    challenge.focus({ preventScroll: true });
    challenge.scrollIntoView({ block: "start" });
  }, "text-button go-challenge");
  position.append(jump);
  const statement = element("div", "markdown");
  statement.innerHTML = lesson.defiHtml;
  const result = element("p", "check-result");
  result.setAttribute("role", "status");
  const correction = element("div", "correction");
  correction.append(result);
  const onward = next
    ? link(strings.nextLesson(next.title), routes.lesson(next.id), "button onward")
    : link(strings.finishCourse, routes.device, "button onward");
  onward.hidden = completed.hidden;
  const controls = element("div", "challenge-actions");
  let checking = false;

  function setChecking(value: boolean) {
    checking = value;
    if (lesson.check) primary.textContent = value ? strings.cancelCheck : strings.verify;
    result.className = "check-result";
    result.textContent = value ? strings.checking : "";
    correction.querySelector("button")?.remove();
  }

  function verdict(passed: boolean, message = "") {
    setChecking(false);
    if (passed) {
      markProgress(lesson.id, "reussie");
      completed.hidden = false;
      result.classList.add("check-success");
      result.append(element("span", "success-stamp", strings.success));
      onward.hidden = false;
    } else {
      result.classList.add("check-failed");
      const { text, pixel } = drawingVerdict(message);
      result.textContent = text || strings.retry;
      if (pixel) {
        correction.append(button(strings.inspectPixel(...pixel), () => {
          workspace.inspectPixel(...pixel);
        }, "button button-small inspect-pixel"));
      }
    }
    const bounds = challenge.getBoundingClientRect();
    if (bounds.top < innerHeight && bounds.bottom > 0) {
      if (panelNav.node.offsetHeight && bounds.height + 80 <= innerHeight) {
        challenge.scrollIntoView({ block: "start" });
      } else {
        (passed ? onward : correction).scrollIntoView({ block: "nearest" });
      }
    }
  }

  const workspace = createWorkspace({
    id: lesson.id,
    starter: lesson.starter,
    onCheck: verdict,
    onChange() { setChecking(false); },
  });
  const primary = button(lesson.check ? strings.verify : strings.complete, () => {
    if (!lesson.check) verdict(true);
    else if (checking) workspace.stop();
    else {
      setChecking(true);
      workspace.verify(lesson.check);
    }
  }, "button button-primary");
  const hint = element("details", "hint");
  hint.append(element("summary", "", strings.hint), element("p", "", lesson.hint));
  const observation = element("p", "observation");
  observation.append(element("strong", "", strings.observe), " ", lesson.observe);
  const model = button(strings.showModel, () => workspace.showModel(lesson.solution), "button button-small");
  controls.append(primary, button(strings.showSolution, () => workspace.loadSolution(lesson.solution), "text-button"));
  challenge.append(element("h2", "", strings.challenge), statement, observation, model, hint, controls, correction, onward);
  prose.append(body);
  attachSnippets(prose, workspace.trySnippet);

  const { editorPane, machinePane } = workspace;
  const panelNav = createPanelNav([
    { label: strings.lesson, node: prose },
    { label: strings.code, node: editorPane, focus: workspace.focusEditor },
    { label: strings.output, node: machinePane, focus: workspace.focusScreen },
    { label: strings.challenge, node: challenge },
  ]);
  const layout = element("div", "workspace lesson-workspace");
  const tools = element("div", "lesson-tools");
  tools.append(editorPane, machinePane);
  layout.append(prose, tools, challenge);
  node.append(heading, panelNav.node, layout);
  return {
    node,
    program: () => workspace.program(lesson.title, routes.lesson(lesson.id)),
    dispose() {
      panelNav.dispose();
      workspace.dispose();
    },
  };
}
