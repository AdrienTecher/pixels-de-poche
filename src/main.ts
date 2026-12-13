import "@fontsource/atkinson-hyperlegible/400.css";
import "@fontsource/atkinson-hyperlegible/700.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/600.css";
import catalog from "virtual:catalog";
import pages from "virtual:pages";
import { button, element, link } from "./ui/dom.ts";
import { devicePage } from "./ui/pages/device.ts";
import { homePage } from "./ui/pages/home.ts";
import { classroomMode } from "./ui/progress.ts";
import type { Program } from "./ui/program.ts";
import { currentRoute, routes, type Route } from "./ui/router.ts";
import { strings } from "./ui/strings.ts";
import "./ui/styles/tokens.css";
import "./ui/styles/site.css";
import "./ui/styles/home.css";
import "./ui/styles/workspace.css";
import "./ui/styles/device.css";

interface Page {
  node: HTMLElement;
  program?(): Program;
  dispose?(): void;
}

function missingPage(): Page {
  const node = element("section", "device-page");
  node.append(element("h1", "", strings.missingPage), link(strings.backToCourse, routes.course));
  return { node };
}

function loadFailure(): Page {
  const node = element("section", "device-page");
  node.append(element("h1", "", strings.loadFailed), button(strings.reloadPage, () => location.reload()));
  return { node };
}

// Importing the editor can take a moment on school Wi-Fi. Only mount a workspace
// (and record progress) if this is still the requested route after the download.
async function loadPage(route: Route, program?: Program): Promise<() => Page> {
  switch (route.kind) {
    case "home": return () => homePage(catalog);
    case "device": return () => devicePage(pages["sur-ta-calculatrice"], program);
    case "sandbox": {
      const { sandboxPage } = await import("./ui/pages/sandbox.ts");
      return () => sandboxPage(catalog);
    }
    case "lesson": {
      if (!catalog.some(({ id }) => id === route.id)) return missingPage;
      const [{ lessonPage }, { default: lessons }] = await Promise.all([
        import("./ui/pages/lesson.ts"), import("virtual:lessons"),
      ]);
      const lesson = lessons.find(({ id }) => id === route.id);
      return lesson ? () => lessonPage(lesson, lessons) : missingPage;
    }
    default: return missingPage;
  }
}

const app = document.querySelector("#app");
if (app) {
  const header = element("header", "site-header");
  const bar = element("div", "site-bar");
  const brand = link("", routes.home, "wordmark");
  brand.setAttribute("aria-label", strings.site);
  const mark = element("span", "brand-mark");
  mark.setAttribute("aria-hidden", "true");
  brand.append(mark, element("span", "brand-name", strings.site));
  const nav = element("nav", "site-nav");
  nav.setAttribute("aria-label", strings.navigation);
  const sandbox = link(strings.sandbox, routes.sandbox);
  const device = link(strings.devicePage, routes.device);
  nav.append(sandbox, device);
  bar.append(brand, nav);
  header.append(bar);
  if (classroomMode) {
    const notice = element("p", "class-notice");
    notice.append(element("strong", "", strings.classroom), " · ", strings.classNotice);
    header.append(notice);
  }
  const main = element("main", "main");
  main.id = "contenu";
  const skip = link(strings.skip, "#contenu", "skip-link");
  skip.addEventListener("click", (event) => {
    event.preventDefault();
    main.scrollIntoView();
    main.tabIndex = -1;
    main.focus();
  });
  app.append(skip, header, main);

  let page: Page | undefined;
  let latest = 0;
  async function render(focus: boolean) {
    const request = ++latest;
    const hash = location.hash;
    const route = currentRoute(hash);
    // Carry only the visible editor across this navigation. Never collect other saved scripts.
    const program = route.kind === "device" ? page?.program?.() : undefined;
    page?.dispose?.();
    page = undefined;
    for (const [anchor, current] of [[brand, "home"], [sandbox, "sandbox"], [device, "device"]] as const) {
      if (route.kind === current) anchor.setAttribute("aria-current", "page");
      else anchor.removeAttribute("aria-current");
    }
    const loading = element("p", "loading", strings.loading);
    loading.setAttribute("role", "status");
    main.replaceChildren(loading);
    const mount = await loadPage(route, program).catch(() => loadFailure);
    if (request !== latest || hash !== location.hash) return;
    page = mount();
    main.replaceChildren(page.node);
    const heading = main.querySelector("h1");
    const title = heading?.textContent;
    document.title = title && title !== strings.site ? `${title} · ${strings.site}` : strings.site;
    if (location.hash === routes.course) {
      const course = main.querySelector<HTMLElement>("#parcours");
      course?.focus({ preventScroll: true });
      course?.scrollIntoView();
    } else if (focus) {
      window.scrollTo(0, 0);
      if (heading) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
    }
  }

  history.scrollRestoration = "manual";
  void render(false);
  window.addEventListener("hashchange", () => { void render(true); });
}
