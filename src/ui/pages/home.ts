import type { CatalogEntry } from "virtual:catalog";
import { createArcade, projects } from "../arcade.ts";
import { element, link } from "../dom.ts";
import { classroomMode, courseProgress, type Progress } from "../progress.ts";
import { routes } from "../router.ts";
import { lessonSprite } from "../sprite.ts";
import { strings } from "../strings.ts";

function lessonCard(lesson: CatalogEntry, status: Progress | "new") {
  const row = element("li");
  const card = link("", routes.lesson(lesson.id), "lesson-card");
  card.dataset.status = status;
  const meta = element("div", "card-meta");
  meta.append(
    element("span", "card-number", strings.lessonNumber(lesson.order)),
    element("span", `progress-label progress-${status}`, strings.progress[status]),
  );
  const heading = element("div", "card-heading");
  heading.append(lessonSprite(lesson.id), element("strong", "card-title", lesson.game?.title ?? lesson.title));
  card.append(meta, heading, element("span", "card-summary", lesson.summary));
  row.append(card);
  return row;
}

export function homePage(lessons: CatalogEntry[]) {
  const { states, done, resume } = courseProgress(lessons);
  const started = resume && states[resume.id] === "en-cours";
  const node = element("div", "home-page");
  const hero = element("section", "hero");
  const intro = element("div", "hero-intro");
  const title = element("h1", "hero-title");
  title.append(element("span", "pixel-title", "Pixels"), " de poche");
  const actions = element("div", "hero-actions");
  const label = !resume ? strings.create : started ? strings.resume : done > 0 ? strings.continue : strings.start;
  const start = link(label, resume ? routes.lesson(resume.id) : routes.sandbox, "button button-primary hero-start");
  actions.append(start, link(strings.viewCourse, routes.course, "course-jump"));
  intro.append(
    title,
    element("p", "hero-tagline", strings.tagline),
    actions,
  );
  if (started || done > 0) {
    intro.append(element("p", "resume-label", resume
      ? `${strings.lessonLabel(resume.order)} · ${resume.title}`
      : strings.finished));
  }
  const arcade = createArcade(lessons);
  hero.append(intro, arcade.node);

  const course = element("section", "course");
  const header = element("div", "course-header");
  const heading = element("h2", "course-title", strings.course);
  heading.id = "parcours";
  heading.tabIndex = -1;
  const progress = element("div", "course-progress");
  const blocks = element("div", "progress-blocks");
  blocks.setAttribute("aria-hidden", "true");
  for (const { id } of lessons) blocks.append(element("span", states[id] ?? "new"));
  if (started || done > 0) progress.append(blocks, element("span", "", strings.completed(done, lessons.length)));
  else progress.textContent = strings.overview(lessons.length, projects(lessons).length);
  header.append(heading, progress);
  course.append(header);
  for (const [index, kind] of ["dessin", "interactif", "projet"].entries()) {
    const group = element("section", `course-part part-${kind}`);
    const part = lessons.filter((lesson) => lesson.kind === kind);
    const first = part.at(0);
    const last = part.at(-1);
    if (!first || !last) continue;
    const label = element("div", "course-heading");
    label.append(
      element("h3", "", strings.courseParts[index]),
      element("span", "course-range", strings.courseRange(first.order, last.order)),
    );
    const cards = element("ul", "lesson-cards");
    for (const lesson of part) cards.append(lessonCard(lesson, states[lesson.id] ?? "new"));
    group.append(label, cards);
    course.append(group);
  }
  const shared = element("section", "class-mode");
  const info = element("div");
  info.append(
    element("h2", "", classroomMode ? strings.classroom : strings.sharedComputer),
    element("p", "", classroomMode ? strings.classAdvice : strings.classIntro),
  );
  const fresh = link(classroomMode ? strings.classNext : strings.classStart, "?mode=classe", "button");
  fresh.target = "_blank";
  // An opener would give the next pupil a copy of this tab's sessionStorage.
  fresh.rel = "noopener";
  shared.append(info, fresh);
  node.append(hero, course, shared);
  return { node, dispose: arcade.dispose };
}
