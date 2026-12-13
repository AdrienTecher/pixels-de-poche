// Longer, optional playthroughs. Send only keys to the unmodified lesson scripts.
// The drawing checks run in the interpreter after the virtual clock stops.
import { strict as assert } from "node:assert";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { encodePng } from "../scripts/png.ts";
import { parseLesson } from "../src/content/parse.ts";
import { KEYS, SCREEN_HEIGHT, SCREEN_WIDTH } from "../src/runtime/contract.ts";
import { play, type Controller } from "./unit/play.ts";

const flag = process.argv.indexOf("--frames");
const frames = flag === -1 ? undefined : process.argv[flag + 1];
if (frames) mkdirSync(frames, { recursive: true });

function offset(x: number, y: number) {
  return (SCREEN_WIDTH * y + x) * 4;
}

function steer(keys: Int32Array, distance: number, margin: number) {
  keys[KEYS.KEY_LEFT] = Number(distance < -margin);
  keys[KEYS.KEY_RIGHT] = Number(distance > margin);
}

const harvest: Controller = (_, pixels, keys) => {
  // Read the basket's blue edge and sample the fruit between its markings.
  let basket = 0;
  while (basket < SCREEN_WIDTH && pixels[offset(basket, 193)] !== 0) basket++;
  for (let y = 34; y < SCREEN_HEIGHT; y += 5) {
    for (let x = 0; x < SCREEN_WIDTH; x += 5) {
      const green = pixels[offset(x, y) + 1];
      if (green !== 130 && green !== 73) continue;
      const distance = x - (basket + 24);
      if (green === 130) steer(keys, distance, 3);
      else if (Math.abs(distance) > 48) steer(keys, 0, 0);
      else steer(keys, x < 160 ? 1 : -1, 0);
      return;
    }
  }
  throw new Error("Fruit missing from the playfield");
};

const rebound: Controller = (_, pixels, keys) => {
  // Blue on the bottom row is the paddle. The ball is ten pixels wide.
  const blue = (x: number, y: number) => pixels[offset(x, y)] === 0 && pixels[offset(x, y) + 2] === 255;
  let paddle = 0;
  while (paddle < SCREEN_WIDTH && !blue(paddle, 201)) paddle++;
  for (let y = 26; y < 198; y += 8) {
    for (let x = 0; x < SCREEN_WIDTH; x += 8) {
      if (!blue(x, y)) continue;
      steer(keys, x - (paddle + 28), 2);
      return;
    }
  }
  // The result screen has no ball. Its level counter is checked below.
};

function snake(): Controller {
  // A cycle through all 160 cells. Cross each row in turn, then come back
  // up column zero. The initial head and tail already lie on this cycle.
  let x = 4;
  let y = 4;
  return (now, _, keys) => {
    if ((now - 10) % 170 !== 0) return;
    keys.fill(0);
    if (x === 0 && y > 0) {
      keys[KEYS.KEY_UP] = 1;
      y--;
    } else if ((x === 15 && y % 2 === 0) || (x === 1 && y % 2 === 1 && y < 9)) {
      keys[KEYS.KEY_DOWN] = 1;
      y++;
    } else if (y % 2 === 0) {
      keys[KEYS.KEY_RIGHT] = 1;
      x++;
    } else {
      keys[KEYS.KEY_LEFT] = 1;
      x--;
    }
  };
}

async function game(id: string, ms: number, controller: () => Controller, checks: [string, string]) {
  const name = `${id}.md`;
  const parsed = parseLesson(name, readFileSync(new URL(`../content/lessons/${name}`, import.meta.url), "utf8"));
  if (!parsed.ok) throw new Error(parsed.error.message);
  const { game, solution } = parsed.value;
  assert(game);
  for (const [mode, code, check] of [
    ["example", game.code, checks[0]], ["solution", solution, checks[1]],
  ] as const) {
    const run = await play(code, { seed: 1234, ms, keys: [] }, check, controller());
    assert(run.cut, `${id} ${mode} ended before replay`);
    assert(run.check?.passed, run.checkError?.traceback);
    if (frames) {
      const image = encodePng(run.frame.pixels, SCREEN_WIDTH, SCREEN_HEIGHT);
      writeFileSync(join(frames, `${id}-${mode}.png`), image);
    }
    console.log(`ok ${id} ${mode} · ${check}`);
  }
}

await game("11-cueillette", 180_000, () => harvest, [
  "assert score == 101 and vies == 3",
  "assert score == 134 and vies == 3",
]);
const filled = 'assert message == "Grille remplie"';
await game("12-serpentin", 1_000_000, snake, [filled, filled]);
await game("13-rebonds", 180_000, () => rebound, ["assert niveau == 4", "assert niveau == 4"]);
