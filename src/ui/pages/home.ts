import type { RenderedLesson } from "virtual:lessons";
import { createRuntime } from "../../runtime/index.ts";
import { createCalculator } from "../calculator.ts";
import demo from "../demo.py?raw";
import { button, element, link } from "../dom.ts";
import { progressFor } from "../progress.ts";
import { routes } from "../router.ts";
import { strings } from "../strings.ts";

const parts = [
  { title: strings.courseParts[0], from: 0, to: 3 },
  { title: strings.courseParts[1], from: 4, to: 10 },
  { title: strings.courseParts[2], from: 11, to: 13 },
];

export function homePage(lessons: RenderedLesson[]) {
  const node = element("div", "home-page");
  const hero = element("section", "hero");
  const intro = element("div", "hero-intro");
  const first = lessons[0];
  intro.append(
    element("h1", "hero-title", strings.site),
    element("p", "hero-tagline", strings.tagline),
    link(strings.start, first ? routes.lesson(first.id) : routes.sandbox, "button button-primary hero-start"),
  );
  const stage = element("div", "hero-stage");
  const result = createRuntime();
  const calculator = createCalculator(result, true);
  calculator.showStill();
  stage.append(calculator.node);
  if (result.ok) {
    const runtime = result.value;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    if (!reduced.matches) runtime.run(demo);
    const toggle = button(runtime.running ? strings.pauseDemo : strings.playDemo, () => {
      if (runtime.running) runtime.stop();
      else runtime.run(demo);
      toggle.textContent = runtime.running ? strings.pauseDemo : strings.playDemo;
    }, "button button-small demo-toggle");
    stage.append(toggle);
  }
  hero.append(intro, stage);

  const course = element("section", "course");
  course.id = "parcours";
  course.append(element("h2", "course-title", strings.course));
  const columns = element("div", "course-parts");
  for (const part of parts) {
    const group = element("section", "course-part");
    const count = (value: number) => value.toString().padStart(2, "0");
    const heading = element("div", "course-heading");
    heading.append(
      element("h3", "", part.title),
      element("span", "course-range", `${count(part.from)}–${count(part.to)}`),
    );
    group.append(heading);
    const cards = element("ul", "lesson-cards");
    for (const lesson of lessons.filter(({ order }) => order >= part.from && order <= part.to)) {
      const row = element("li");
      const card = link("", routes.lesson(lesson.id), "lesson-card");
      const order = element("span", "card-number", count(lesson.order));
      const info = element("div", "lesson-card-info");
      const status = progressFor(lesson.id) ?? "new";
      info.append(
        element("strong", "card-title", lesson.title),
        element("span", "card-summary", lesson.summary),
        element("span", `progress-label progress-${status}`, strings.progress[status]),
      );
      card.append(order, info);
      row.append(card);
      cards.append(row);
    }
    group.append(cards);
    columns.append(group);
  }
  course.append(columns);
  node.append(hero, course);
  return {
    node,
    dispose() {
      calculator.dispose();
      if (result.ok) result.value.dispose();
    },
  };
}
