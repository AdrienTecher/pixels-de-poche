import { describe, expect, it } from "vitest";
import { parseColor, quantize } from "../../src/runtime/colors.ts";
import { SCREEN_HEIGHT, SCREEN_WIDTH } from "../../src/runtime/contract.ts";
import atlas from "../../src/runtime/font/atlas.json" with { type: "json" };
import { clearFrame, FRAME_BYTES, Framebuffer } from "../../src/runtime/framebuffer.ts";

const black = [0, 0, 0] as const;
const white = [255, 255, 255] as const;

function screen(): Framebuffer {
  const pixels = new Uint8ClampedArray(FRAME_BYTES);
  clearFrame(pixels);
  return new Framebuffer(pixels);
}

describe("colors", () => {
  it("parses RGB triples, hex strings and supported names", () => {
    expect(parseColor([-20, 128, 300])).toEqual({ ok: true, value: [0, 128, 255] });
    expect(parseColor("#aB09f0")).toEqual({ ok: true, value: [171, 9, 240] });
    for (const name of ["red", "green", "blue", "black", "white", "yellow", "pink", "orange", "purple", "brown", "gray", "grey"]) {
      expect(parseColor(name).ok, name).toBe(true);
    }
    expect(parseColor("gray")).toEqual(parseColor("grey"));
  });

  it("rejects malformed or unsupported colors", () => {
    for (const invalid of ["#fff", "#zt1399", "cyan", "constructor", 123, [1, 2], [1, "2", 3], [0, 1.5, 2]]) {
      expect(parseColor(invalid)).toEqual({ ok: false, error: "invalid-color" });
    }
  });

  it("quantizes white and intermediate values to RGB565", () => {
    expect(quantize(white)).toEqual([248, 252, 248]);
    expect(quantize([15, 15, 15])).toEqual([8, 12, 8]);
  });
});

describe("framebuffer", () => {
  it("does not write offscreen or wrap a clipped rectangle into the next row", () => {
    const frame = screen();
    frame.setPixel(-1, 1, black);
    frame.setPixel(SCREEN_WIDTH, 0, black);
    expect(frame.getPixel(-1, 1)).toEqual(black);
    expect(frame.getPixel(0, 1)).toEqual(quantize(white));
    expect(frame.getPixel(SCREEN_WIDTH - 1, 0)).toEqual(quantize(white));

    frame.fillRect(SCREEN_WIDTH - 1, -1, 4, 3, [255, 0, 0]);
    expect(frame.getPixel(SCREEN_WIDTH - 1, 0)).toEqual([248, 0, 0]);
    expect(frame.getPixel(SCREEN_WIDTH - 1, 1)).toEqual([248, 0, 0]);
    expect(frame.getPixel(SCREEN_WIDTH - 1, 2)).toEqual(quantize(white));
    expect(frame.getPixel(0, 1)).toEqual(quantize(white));
    expect(frame.getPixel(0, SCREEN_HEIGHT)).toEqual(black);
  });

  it("draws negative extents up and left with half-open edges", () => {
    const frame = screen();
    frame.fillRect(3, 5, -4, -2, black);
    expect(frame.getPixel(0, 3)).toEqual(black);
    expect(frame.getPixel(2, 4)).toEqual(black);
    expect(frame.getPixel(3, 4)).toEqual(quantize(white));
    expect(frame.getPixel(2, 5)).toEqual(quantize(white));
    frame.fillRect(4, 4, 4, 0, black);
    expect(frame.getPixel(4, 4)).toEqual(quantize(white));
  });

  it("blends glyph alpha before quantizing and draws unknown characters as question marks", () => {
    const frame = screen();
    frame.drawString("A🧭?", 0, 0, [255, 0, 0], [0, 0, 255]);
    const alpha = atob(atlas.glyphs.A);
    expect([...alpha].some((byte) => byte.charCodeAt(0) > 0 && byte.charCodeAt(0) < 255)).toBe(true);
    for (let y = 0; y < atlas.height; y++) {
      for (let x = 0; x < atlas.width; x++) {
        const opacity = alpha.charCodeAt(y * atlas.width + x);
        expect(frame.getPixel(x, y)).toEqual(quantize([opacity, 0, 255 - opacity]));
        expect(frame.getPixel(atlas.width + x, y)).toEqual(frame.getPixel(2 * atlas.width + x, y));
      }
    }
  });

  it("clips text cells instead of wrapping", () => {
    const frame = screen();
    frame.drawString("  ", SCREEN_WIDTH - 1, -17, white, black);
    expect(frame.getPixel(SCREEN_WIDTH - 1, 0)).toEqual(black);
    expect(frame.getPixel(0, 1)).toEqual(quantize(white));
    expect(frame.getPixel(SCREEN_WIDTH - 1, 1)).toEqual(quantize(white));
  });
});
