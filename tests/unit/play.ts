import { readFileSync } from "node:fs";
import type { GoldenSpec } from "../../src/content/schema.ts";
import { KEYS, KEY_SLOTS } from "../../src/runtime/contract.ts";
import { runEngine } from "../../src/runtime/engine.ts";
import { FRAME_BYTES, Framebuffer } from "../../src/runtime/framebuffer.ts";

const shim = (name: string) => readFileSync(new URL(`../../src/runtime/shims/${name}.py`, import.meta.url), "utf8");
const shims = { kandinsky: shim("kandinsky"), ion: shim("ion"), time: shim("time") };

export type Controller = (now: number, pixels: Uint8ClampedArray, keys: Int32Array) => void;

export async function play(code: string, golden: GoldenSpec, check?: string, control?: Controller) {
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
      if (now > 0) control?.(now, pixels, keys);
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
