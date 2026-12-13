import type { Lesson } from "../content/schema.ts";
import { button, element } from "./dom.ts";
import { strings } from "./strings.ts";

export function createPrediction({ id, prediction }: Pick<Lesson, "id" | "prediction">) {
  const panel = element("section", "prediction");
  const heading = element("h2", "", strings.predict);
  const question = element("p", "", prediction.question);
  question.id = "prediction-question";
  const choices = element("div", "prediction-choices");
  choices.setAttribute("role", "group");
  choices.setAttribute("aria-labelledby", question.id);
  const response = element("p", "prediction-answer");
  response.setAttribute("role", "status");
  const buttons = prediction.options.map((option) => {
    const choice = button(option.label, () => {
      for (const other of buttons) other.setAttribute("aria-pressed", String(other === choice));
      panel.dataset.verdict = option.correct ? "correct" : "retry";
      response.replaceChildren(
        element("strong", "", option.correct ? strings.rightPrediction : strings.tryAgain),
        " ", option.feedback,
      );
    }, "button button-small");
    choice.setAttribute("aria-pressed", "false");
    return choice;
  });
  choices.append(...buttons);
  panel.append(heading, question);
  const drawing = diagram(id);
  if (drawing) {
    // All values in this SVG are local constants. Lesson strings only enter text nodes.
    const picture = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    picture.setAttribute("viewBox", "0 0 300 88");
    picture.setAttribute("aria-hidden", "true");
    picture.innerHTML = drawing;
    panel.append(picture);
  }
  panel.append(choices, response);
  return panel;
}

const blue = "#3446d6";
const yellow = "#ffcc58";
const red = "#db4037";
const mint = "#13825b";
const pale = "#ccd5ff";
const ink = "#292855";
const white = "#ffffff";

const block = (x: number, y: number, w: number, h: number, fill = blue) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
const line = (d: string, stroke = ink) =>
  `<path d="${d}" stroke="${stroke}" stroke-width="2" fill="none"/>`;
const label = (x: number, y: number, text: string, fill = ink) =>
  `<text x="${x}" y="${y}" text-anchor="middle" fill="${fill}">${text}</text>`;
const reveal = (solution: string, before = "") =>
  `<g class="answer">${solution}</g><g class="before">${before}</g>`;
const times = (count: number, draw: (index: number) => string) =>
  Array.from({ length: count }, (_, i) => draw(i)).join("");

// A magnified part of each problem. The question and feedback also stand alone.
function diagram(id: string) {
  switch (id) {
    case "00-bienvenue":
      return line("M58 77V11H259m-6 -5 6 5-6 5M52 71l6 6 6-6")
        + label(272, 16, "x") + label(42, 80, "y") + label(42, 15, "0")
        + line("M158 12V39H59", pale) + reveal(block(153, 34, 10, 10, "#e5b3b0"), block(153, 34, 10, 10, red))
        + label(215, 43, "(160, 111)")
        + reveal(line("M158 46V58m-4-4 4 4 4-4", blue) + block(153, 61, 10, 10, red)
          + label(215, 71, "(160, 171)", blue));
    case "01-rectangles":
      return block(70, 29, 160, 51, yellow) + block(89, 39, 23, 22) + block(188, 39, 23, 22)
        + line("M70 10V25M229 10V25M70 17H229") + label(149, 13, "160 px")
        + label(48, 41, "80") + reveal(label(254, 41, "239"), label(248, 41, "?"));
    case "02-texte":
      return times(7, (i) => block(23 + i * 32, 24, 31, 40) + label(38 + i * 32, 49, "Atelier"[i]!, white))
        + block(247, 24, 31, 40, pale) + label(24, 17, "50")
        + reveal(label(248, 17, "120"), label(248, 17, "?"));
    case "03-boucles":
      return times(12, (i) => {
        const x = 89 + i % 4 * 32;
        const y = 6 + Math.floor(i / 4) * 26;
        return block(x, y, 26, 22, i % 2 ? blue : ink) + reveal(label(x + 13, y + 16, String(i + 1), white));
      });
    case "04-animer":
      return block(107, 9, 48, 48, "#8295ef") + block(123, 9, 48, 48)
        + line("M107 64v8m0-4h64m0-4v8") + label(86, 38, "20") + label(191, 38, "52")
        + reveal(label(139, 84, "32 px", blue), label(139, 84, "?"));
    case "05-touches":
      return block(55, 9, 84, 32, blue) + block(161, 9, 84, 32, blue)
        + label(97, 30, "← if", white) + label(203, 30, "elif →", white)
        + reveal(line("M97 44v11l17 11", blue) + label(160, 72, "Gauche"), label(150, 72, "?"));
    case "06-deplacer":
      return line("M78 4v68h167") + block(139, 32, 40, 40) + line("M80 32H139", pale)
        + label(213, 56, "20 px") + label(55, 73, "221")
        + reveal(label(55, 37, "202", blue), label(55, 37, "?"));
    case "07-chute":
      return times(3, (i) => block(49 + 70 * i, 31, 60, 39, i === 1 ? blue : pale)
        + label(79 + 70 * i, 22, `ys[${i}]`)
        + (i === 1 ? reveal(label(149, 56, "89", white), label(149, 56, "85", white))
          : label(79 + 70 * i, 56, i === 0 ? "38" : "130")));
    case "08-collisions":
      return block(49, 18, 104, 52) + block(153, 8, 98, 62, "#abadbd")
        + label(49, 85, "110") + label(163, 85, "136")
        + reveal(line("M151 10V72", yellow) + label(124, 49, "135", white));
    case "09-score":
      return times(3, (i) => block(27 + 85 * i, 10, 76, 33, i ? mint : red)
        + label(65 + 85 * i, 32, i ? "Pris" : "Raté", white))
        + reveal(label(150, 72, "2 − 1 = 1 vie"), label(150, 72, "2 vies → ?"));
    case "10-cadence":
      return line("M45 45H255", blue)
        + times(5, (i) => block(37 + 52 * i, 37, 16, 16, i === 4 ? blue : pale))
        + label(72, 26, "5 px") + label(45, 72, "0")
        + reveal(label(253, 72, "20"), label(253, 72, "?"));
    case "11-cueillette":
      return times(3, (i) => {
        const x = 69 + i * 81;
        return block(x - 9, 14, 18, 18, i === 1 ? "#724020" : "#ff8722")
          + block(x - 7, 21, 14, 4, i === 1 ? white : ink)
          + (i === 1 ? "" : block(x - 2, 16, 4, 14, ink))
          + block(x, 10, 7, 4, mint) + label(x, 54, i === 1 ? "Évité" : "Pris")
          + reveal(label(x, 78, i === 1 ? "0" : "+1", mint));
      });
    case "12-serpentin":
      return times(18, (i) => block(76 + i % 6 * 25, 7 + Math.floor(i / 6) * 25, 23, 23, pale))
        + times(3, (i) => block(76 + i * 25, 32, 23, 23, mint))
        + label(137, 48, "→", white) + label(261, 48, "(4, 4)")
        + reveal(block(126, 7, 23, 23, mint) + label(137, 24, "↑", white) + label(261, 23, "(4, 3)"));
    case "13-rebonds":
      return block(92, 68, 116, 10) + block(143, 54, 14, 14, red)
        + line("M112 12l29 39m-9-2 9 2 1-9")
        + reveal(line("M159 51l29-39m-9 2 9-2 1 9", mint), label(182, 29, "?"));
  }
}
