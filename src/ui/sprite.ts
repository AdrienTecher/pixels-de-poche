import sprites from "./art/sprites.svg?no-inline";

export function lessonSprite(id: string) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("class", "lesson-sprite");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("shape-rendering", "crispEdges");
  const use = document.createElementNS(ns, "use");
  use.setAttribute("href", `${sprites}#${id}`);
  svg.append(use);
  return svg;
}
