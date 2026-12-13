import type { RenderedLesson } from "virtual:lessons";
import type { Game } from "../content/schema.ts";
import { createRuntime } from "../runtime/index.ts";
import { createCalculator } from "./calculator.ts";
import { button, element, link } from "./dom.ts";
import { errorHint } from "./error-hints.ts";
import { routes } from "./router.ts";
import { lessonSprite } from "./sprite.ts";
import { strings } from "./strings.ts";

type Project = RenderedLesson & { game: Game };
export const projects = (lessons: RenderedLesson[]) =>
  lessons.filter((lesson): lesson is Project => !!lesson.game);

const covers = import.meta.glob<string>("./art/*.png", { eager: true, import: "default" });

export function coverFor({ id }: Project) {
  return covers[`./art/${id.slice(3)}.png`];
}

function play(project: Project, dialog: HTMLDialogElement) {
  const { game } = project;
  const result = createRuntime();
  const calculator = createCalculator(result, { playing: true });
  const title = element("h2", "", game.title);
  title.id = "game-title";
  const close = button("×", () => dialog.close(), "button close-game");
  close.setAttribute("aria-label", strings.close);
  const help = element("div", "game-guide");
  const label = element("p", "game-number", strings.lessonLabel(project.order));
  const status = element("p", "game-status");
  status.setAttribute("role", "status");
  const actions = element("div", "game-actions");
  const projectLink = link(strings.buildGame, routes.lesson(project.id), "button button-primary");
  actions.append(projectLink);

  function start() {
    if (!result.ok) return;
    result.value.stop();
    status.textContent = "";
    calculator.focus();
    calculator.sweep();
    result.value.run(game.code);
  }

  if (result.ok) {
    actions.append(button(strings.replay, start, "text-button"));
    result.value.on((event) => {
      if (event.kind === "error") {
        status.textContent = event.error.type === "KeyboardInterrupt" ? strings.gameStopped : errorHint(event.error);
      }
    });
  }
  help.append(label, title, element("p", "", game.instructions), actions, status);
  dialog.setAttribute("aria-labelledby", title.id);
  dialog.replaceChildren(close, help, calculator.node);
  dialog.showModal();
  start();

  return () => {
    calculator.dispose();
    if (result.ok) result.value.dispose();
    dialog.replaceChildren();
  };
}

export function createArcade(lessons: RenderedLesson[]) {
  const games = projects(lessons);
  const node = element("section", "arcade");
  node.setAttribute("aria-label", strings.arcade);
  const dialog = element("dialog", "game-dialog");
  let disposeGame: (() => void) | undefined;

  function dispose() {
    disposeGame?.();
    disposeGame = undefined;
    if (dialog.open) dialog.close();
  }
  dialog.addEventListener("close", () => { if (!dialog.open) dispose(); });
  dialog.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    dialog.close();
  }, { capture: true });

  const poster = element("img", "game-cover");
  poster.width = 256;
  poster.height = 144;
  poster.alt = "";
  const start = button("", () => {
    const project = games[selected];
    if (!project || dialog.open) return;
    disposeGame?.();
    disposeGame = play(project, dialog);
  }, "game-play");
  start.setAttribute("aria-haspopup", "dialog");
  start.append(poster, element("span", "play-label", strings.play));
  const choices = element("div", "cartridges");
  choices.setAttribute("role", "group");
  choices.setAttribute("aria-label", strings.chooseGame);
  const buttons = games.map((project, index) => {
    const choice = button(project.game.title, () => select(index), "cartridge");
    choice.prepend(lessonSprite(project.id));
    return choice;
  });
  let selected = 0;
  function select(index: number) {
    const project = games[index];
    if (!project) return;
    selected = index;
    buttons.forEach((choice, i) => choice.setAttribute("aria-pressed", String(i === index)));
    poster.src = coverFor(project) ?? "";
    start.setAttribute("aria-label", strings.playTitle(project.game.title));
  }
  choices.append(...buttons);
  select(selected);
  node.append(start, choices, dialog);
  return { node, dispose };
}
