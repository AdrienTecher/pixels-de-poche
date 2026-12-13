import { readdirSync, readFileSync } from "node:fs";
import MarkdownIt from "markdown-it";
import { describe, expect, it } from "vitest";
import { parseLesson } from "../../src/content/parse.ts";
import type { Lesson } from "../../src/content/schema.ts";
import { drawingVerdict } from "../../src/ui/drawing-verdict.ts";
import { play } from "./play.ts";

const markdown = new MarkdownIt();

function loadLesson(id: string): Lesson {
  const file = `${id}.md`;
  const parsed = parseLesson(file, readFileSync(new URL(`../../content/lessons/${file}`, import.meta.url), "utf8"));
  if (!parsed.ok) throw new Error(parsed.error.message);
  return parsed.value;
}

const pixel = loadLesson("00-bienvenue");
const house = loadLesson("01-rectangles");
const sign = loadLesson("02-texte");
const board = loadLesson("03-boucles");

describe("standalone worked examples", () => {
  // Essayer opens the entire block in a fresh interpreter. A snippet can
  // compile yet still depend on imports or definitions from an earlier step.
  const files = readdirSync(new URL("../../content/lessons/", import.meta.url)).sort();
  for (const file of files.filter((name) => name.endsWith(".md"))) {
    const lesson = loadLesson(file.slice(0, -3));
    const examples = markdown.parse(lesson.body, {}).filter((token) =>
      token.type === "fence" && token.info.trim().split(/\s+/)[0] === "python");
    for (const [index, example] of examples.entries()) {
      it(`runs ${lesson.id} example ${index + 1} by itself`, async () => {
        const { frame } = await play(example.content, lesson.golden);
        expect(frame.pixels.some((channel) => channel !== 255)).toBe(true);
      });
    }
  }
});

describe("drawing checks", () => {
  it.each([
    [pixel, "set_pixel, color"],
    [house, "fill_rect, color"],
    [sign, "fill_rect, draw_string, color"],
    [board, "fill_rect, color"],
  ] as const)("accepts all kandinsky import styles in $id", async (lesson, names) => {
    const wildcard = "from kandinsky import *";
    const [, drawing] = lesson.solution.split(wildcard);
    const calls = new RegExp(`\\b(${names.split(", ").join("|")})\\(`, "g");
    const answers = [
      `${wildcard}${drawing}`,
      `from kandinsky import ${names}${drawing}`,
      `import kandinsky${drawing!.replace(calls, "kandinsky.$1(")}`,
      `import kandinsky as k${drawing!.replace(calls, "k.$1(")}`,
    ];
    for (const answer of answers) {
      const { check } = await play(answer, lesson.golden, lesson.check);
      expect(check).toMatchObject({ passed: true });
    }
  });

  it("accepts a one-pixel rectangle for the line", async () => {
    const { check } = await play(
      "import kandinsky as k\nk.fill_rect(100, 50, 120, 1, 'blue')", pixel.golden, pixel.check,
    );
    expect(check).toMatchObject({ passed: true });
  });

  const draw = (code: string) => `from kandinsky import *\n${code}`;
  const line = "draw_string(ligne, 50, 105, jaune, bleu)";
  it.each([
    [pixel, pixel.solution.replace("range(100, 220)", "range(100, 219)"), [219, 50]],
    [pixel, pixel.solution.replace("range(100, 220)", "range(100, 221)"), [220, 50]],
    [house, house.solution + "\nset_pixel(110, 117, sable)", [110, 117]],
    [house, house.solution + "\nset_pixel(165, 189, sable)", [165, 189]],
    [sign, sign.solution + "\nset_pixel(52, 107, 'red')", [52, 107]],
    [board, board.solution + "\nset_pixel(67, 45, 'white')", [67, 45]],
  ] as const)("points to the changed pixel in $id without repainting it", async (lesson, code, target) => {
    const { frame: original } = await play(code, lesson.golden);
    const { frame: checked, check } = await play(code, lesson.golden, lesson.check);
    expect(check?.passed).toBe(false);
    const { pixel, text } = drawingVerdict(check!.message);
    expect(pixel).toEqual(target);
    expect(text).not.toContain("\n");
    expect(Buffer.from(checked.pixels).equals(Buffer.from(original.pixels))).toBe(true);
  });

  it("only recognises a pair on a separate line inside the physical screen", () => {
    expect(drawingVerdict("Ici.\n(319, 221)")).toEqual({ text: "Ici.", pixel: [319, 221] });
    for (const text of ["Place le point en (20, 15).", "Ici.\n(320, 0)", "Ici.\n(0, 222)", "Ici.\n(-1, 150)"]) {
      expect(drawingVerdict(text)).toEqual({ text });
    }
  });

  it.each([
    ["three isolated pixels", pixel, pixel.solution.replace("range(100, 220)", "(100, 160, 219)"), /chaque pixel/],
    ["a line to x = 319", pixel, pixel.solution.replace("range(100, 220)", "range(100, 320)"), /finir la ligne à x = 219/],
    ["a thick line", pixel, draw("fill_rect(100, 45, 120, 10, color(0, 0, 255))"), /une seule rangée/],
    ["a large blue rectangle", pixel, draw("fill_rect(100, 0, 220, 222, color(0, 0, 255))"), /une seule rangée/],
    ["the named shade of green", house, house.solution.replace("color(0, 255, 0)", "'green'"), /vert demandé/],
    ["the wrong text", sign, sign.solution.replace(line, 'draw_string("Plouf : 9", 50, 105, jaune, bleu)'), /Affiche Places : 7/],
    ["the text at (20, 100)", sign, sign.solution.replace(line, "draw_string(ligne, 20, 100, jaune, bleu)"), /à partir de \(50, 105\)/],
    ["nine columns", board, board.solution.replace("range(8)", "range(9)"), /8 colonnes/],
    ["seven rows", board, board.solution.replace("range(6)", "range(7)"), /6 lignes/],
  ] as const)("rejects %s with a correction", async (_name, lesson, answer, message) => {
    const { check, checkError } = await play(answer, lesson.golden, lesson.check);
    expect(checkError?.type).toBe("AssertionError");
    expect(check).toMatchObject({ passed: false, message: expect.stringMatching(message) });
  });
});

function section(code: string, from: string, until?: string): string {
  const start = code.indexOf(from);
  const end = until === undefined ? code.length : code.indexOf(until, start + from.length);
  if (start < 0 || end < 0) throw new Error(`Missing Python section from ${from} to ${until ?? "end"}`);
  return code.slice(start, end);
}

function step(body: string, index: number) {
  const part = body.split(/^## \d\. .+$/m)[index]!;
  const [prose] = part.split("```python");
  const example = markdown.parse(part, {}).find((token) => token.type === "fence" && token.info.startsWith("python"));
  if (!example) throw new Error(`Missing Python example for project step ${index}`);
  const imports = Array.from(prose!.matchAll(/`(from \w+ import \*)`/g), (match) => match[1]);
  return { prose: prose!, code: example.content, imports };
}

const harvest = loadLesson("11-cueillette");
const snake = loadLesson("12-serpentin");
const bricks = loadLesson("13-rebonds");

describe("recognising a game piece by its shape", () => {
  it("draws a plus on the first ripe fruit and a minus on the next fruit", async () => {
    for (const [ms, sign] of [[20, "plus"], [1110, "minus"]] as const) {
      const { check } = await play(harvest.game!.code, { seed: 1234, ms, keys: [] }, [
        "centre = get_pixel(x + 6, y + 6)",
        "assert centre != get_pixel(x, y)",
        "assert centre == get_pixel(x + 2, y + 6)",
        `assert centre ${sign === "plus" ? "==" : "!="} get_pixel(x + 6, y + 2)`,
      ].join("\n"));
      expect(check).toMatchObject({ passed: true });
    }
  });

  it("marks the one-point seed with a dot and the three-point seed with three strokes", async () => {
    for (const [ms, row, pattern] of [[100, 4, "....#######...."], [545, 2, "..###.###.###.."]] as const) {
      const { frame } = await play(snake.solution, { ...snake.golden, ms });
      const pixels = Array.from({ length: 15 }, (_, i) =>
        frame.getPixel565(32 + 7 * 16 + i, 40 + row * 16 + 7) === 0 ? "#" : ".");
      expect(pixels.join("")).toBe(pattern);
    }
  });
});

describe("replaying the three games", () => {
  it.each([
    { lesson: harvest, x: 75, y: 100 },
    { lesson: snake, x: 70, y: 108 },
    { lesson: bricks, x: 58, y: 112 },
  ])("waits for OK and clears the replay message in $lesson.id", async ({ lesson, x, y }) => {
    // Let each unplayed game end. Only the “OK pour rejouer” prompt uses
    // black ink in this part of the screen, even when the fruit is falling.
    const round = async (code: string, replay: boolean) => {
      const { frame, cut } = await play(code, {
        seed: 1234, ms: 20_240,
        keys: replay ? [
          { at: 20_000, key: "KEY_OK", down: true },
          { at: 20_120, key: "KEY_OK", down: false },
        ] : [],
      });
      expect(cut).toBe(true);
      for (let row = y; row < y + 18; row++) {
        for (let column = x; column < x + 20; column++) {
          if (frame.getPixel565(column, row) === 0) return true;
        }
      }
      return false;
    };
    for (const code of [lesson.game!.code, lesson.solution]) {
      expect(await round(code, false)).toBe(true);
      expect(await round(code, true)).toBe(false);
    }
  });
});

describe("projects assembled from the lesson steps", () => {
  it.each([
    { lesson: harvest, drawing: "panier = 136", helper: "prise", demo: "fill_rect(136", game: "def fruit", imports: ["from random import *"], colors: [] },
    { lesson: snake, drawing: "corps = ", helper: "direction", demo: "dx, dy = 1, 0", game: "def graine_libre", imports: ["from random import *"], colors: ["blanc", "fond"] },
    { lesson: bricks, drawing: "briques = mur(1)", helper: "impact", demo: "fill_rect(18", game: "def retire", imports: ["from ion import *", "from time import *"], colors: ["blanc"] },
  ])("runs each step of $lesson.id", async ({ lesson, drawing, helper, demo, game, imports, colors }) => {
    const second = step(lesson.body, 2);
    const third = step(lesson.body, 3);
    expect(lesson.game?.code).toBe(third.code);
    expect(lesson.game?.code).not.toBe(lesson.solution);
    const starterImports = section(lesson.starter, "from kandinsky", "\n\n");
    const starterDefinitions = section(lesson.starter, "\n\n", drawing).trim();
    const newFunctions = section(second.code, `def ${helper}(`, demo);
    const initialDrawing = section(lesson.starter, drawing);
    expect(third.imports).toEqual(imports);

    let experiment = second.code;
    if (lesson === snake) {
      expect(second.imports).toEqual(["from ion import *", "from time import *"]);
      experiment = [starterImports, ...second.imports, starterDefinitions, newFunctions,
        initialDrawing, section(second.code, demo)].join("\n");
    }
    const newColors = colors.map((name) => {
      expect(third.prose).toContain(`\`${name}\``);
      return third.code.split("\n").find((line) => line.startsWith(`${name} = color(`))!;
    });
    const assembled = [starterImports, ...second.imports, ...third.imports, ...newColors,
      starterDefinitions, newFunctions, section(third.code, game)].join("\n");

    expect((await play(lesson.starter, lesson.golden)).cut).toBe(lesson === harvest);
    expect((await play(experiment, lesson.golden)).cut).toBe(lesson === snake);
    const finished = await play(assembled, lesson.golden);
    expect(finished.cut).toBe(true);
    if (lesson === snake) {
      expect(finished.frame.getPixel(32 + 5 * 16 + 7, 40 + 2 * 16 + 7)).toEqual([0, 170, 90]);
    }
  });

  it("uses the last quick turn and reaches the second seed in Serpentin", async () => {
    const { frame } = await play(snake.solution, {
      ...snake.golden,
      keys: [
        { at: 550, key: "KEY_DOWN", down: true },
        { at: 570, key: "KEY_DOWN", down: false },
        ...snake.golden.keys,
      ],
    });
    const body = [];
    for (let y = 0; y < 10; y++) {
      for (let x = 0; x < 16; x++) {
        if (frame.getPixel(32 + x * 16 + 7, 40 + y * 16 + 7).join() === "0,170,90") body.push([x, y]);
      }
    }
    expect(body).toEqual([[5, 2], [6, 2], [7, 2], [7, 3], [7, 4]]);
  });
});
