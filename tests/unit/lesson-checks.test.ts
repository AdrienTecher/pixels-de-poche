import { readFileSync } from "node:fs";
import MarkdownIt from "markdown-it";
import { describe, expect, it } from "vitest";
import { parseLesson } from "../../src/content/parse.ts";
import type { Lesson } from "../../src/content/schema.ts";
import { KEYS, KEY_SLOTS } from "../../src/runtime/contract.ts";
import { runEngine } from "../../src/runtime/engine.ts";
import { FRAME_BYTES, Framebuffer } from "../../src/runtime/framebuffer.ts";

const markdown = new MarkdownIt();
const shim = (name: string) => readFileSync(new URL(`../../src/runtime/shims/${name}.py`, import.meta.url), "utf8");
const shims = { kandinsky: shim("kandinsky"), ion: shim("ion"), time: shim("time") };

function loadLesson(id: string): Lesson {
  const file = `${id}.md`;
  const parsed = parseLesson(file, readFileSync(new URL(`../../content/lessons/${file}`, import.meta.url), "utf8"));
  if (!parsed.ok) throw new Error(parsed.error.message);
  return parsed.value;
}

async function play(code: string, golden: Lesson["golden"], check?: string) {
  const schedule = [...golden.keys].sort((a, b) => a.at - b.at);
  const keys = new Int32Array(KEY_SLOTS);
  const pixels = new Uint8ClampedArray(FRAME_BYTES);
  let now = 0;
  let next = 0;
  const clock = {
    now: () => now,
    sleep: (ms: number) => {
      now += ms;
      while (next < schedule.length && schedule[next]!.at <= now) {
        const step = schedule[next++]!;
        keys[KEYS[step.key]] = Number(step.down);
      }
    },
  };
  clock.sleep(0);
  const result = await runEngine({
    code, check, shims, seed: golden.seed, pixels, keys, clock,
    budget: { ms: golden.ms, calls: 2_000_000 }, output: () => {},
  });
  if (!result.ok) throw new Error(result.error.traceback);
  return { ...result.value, frame: new Framebuffer(pixels) };
}

const pixel = loadLesson("00-bienvenue");
const house = loadLesson("01-rectangles");
const sign = loadLesson("02-texte");
const board = loadLesson("03-boucles");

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

describe("projects assembled from the lesson steps", () => {
  it.each([
    { lesson: harvest, drawing: "panier = 136", helper: "prise", demo: "fill_rect(136", game: "while True:", imports: ["from random import *"], colors: [] },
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
