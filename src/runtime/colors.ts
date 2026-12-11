import type { Result } from "./contract.ts";

export type RGB = readonly [red: number, green: number, blue: number];

const NAMED_COLORS = new Map<string, number>([
  ["red", 0xff0000],
  ["green", 0x008000],
  ["blue", 0x0000ff],
  ["black", 0x000000],
  ["white", 0xffffff],
  ["yellow", 0xffff00],
  ["pink", 0xffc0cb],
  ["orange", 0xffa500],
  ["purple", 0x800080],
  ["brown", 0xa52a2a],
  ["gray", 0x808080],
  ["grey", 0x808080],
]);

function isChannel(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value);
}

function clampChannel(value: number): number {
  return Math.max(0, Math.min(255, value));
}

export function parseColor(value: unknown): Result<RGB, "invalid-color"> {
  if (typeof value === "string") {
    const packed = /^#[0-9a-f]{6}$/i.test(value)
      ? Number.parseInt(value.slice(1), 16)
      : NAMED_COLORS.get(value);
    if (packed !== undefined) {
      return { ok: true, value: [(packed >> 16) & 255, (packed >> 8) & 255, packed & 255] };
    }
  } else if (Array.isArray(value) && value.length === 3) {
    const [red, green, blue]: unknown[] = value;
    if (isChannel(red) && isChannel(green) && isChannel(blue)) {
      return { ok: true, value: [clampChannel(red), clampChannel(green), clampChannel(blue)] };
    }
  }
  return { ok: false, error: "invalid-color" };
}

export function quantize([red, green, blue]: RGB): RGB {
  return [red & 0xf8, green & 0xfc, blue & 0xf8];
}
