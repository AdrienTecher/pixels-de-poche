import "@fontsource/atkinson-hyperlegible/400.css";
import "@fontsource/atkinson-hyperlegible/700.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/600.css";
import lessons from "virtual:lessons";
import pages from "virtual:pages";
import { element, link } from "./ui/dom.ts";
import { devicePage } from "./ui/pages/device.ts";
import { homePage } from "./ui/pages/home.ts";
import { lessonPage } from "./ui/pages/lesson.ts";
import { sandboxPage } from "./ui/pages/sandbox.ts";
import { currentRoute, routes } from "./ui/router.ts";
import { strings } from "./ui/strings.ts";
import "./ui/styles/tokens.css";
import "./ui/styles/site.css";
import "./ui/styles/home.css";
import "./ui/styles/workspace.css";
import "./ui/styles/sandbox.css";

interface Page {
  node: HTMLElement;
  dispose?(): void;
}

function missingPage(): Page {
  const node = element("section", "device-page");
  node.append(element("h1", "", strings.missingPage), link(strings.backToCourse, routes.course));
  return { node };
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
  function render(focus: boolean) {
    page?.dispose?.();
    const route = currentRoute(location.hash);
    for (const [anchor, current] of [[brand, "home"], [sandbox, "sandbox"], [device, "device"]] as const) {
      if (route.kind === current) anchor.setAttribute("aria-current", "page");
      else anchor.removeAttribute("aria-current");
    }
    switch (route.kind) {
      case "home": page = homePage(lessons); break;
      case "sandbox": page = sandboxPage(lessons); break;
      case "device": page = devicePage(pages["sur-ta-calculatrice"]); break;
      case "lesson": {
        const lesson = lessons.find(({ id }) => id === route.id);
        page = lesson ? lessonPage(lesson, lessons) : missingPage();
        break;
      }
      default: page = missingPage();
    }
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
  render(false);
  window.addEventListener("hashchange", () => render(true));
}
