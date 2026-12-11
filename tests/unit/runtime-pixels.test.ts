import { describe, expect, it } from "vitest";
import { pack565, expand565 } from "../../src/runtime/colors.ts";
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
  it("stores the three primary channels in sixteen bits", () => {
    expect(pack565(255, 0, 0)).toBe(0xf800);
    expect(pack565(0, 255, 0)).toBe(0x07e0);
    expect(pack565(0, 0, 255)).toBe(0x001f);
  });

  it("preserves every stored colour on round trip", () => {
    for (let color = 0; color <= 0xffff; color++) {
      if (pack565(...expand565(color)) !== color) throw new Error(String(color));
    }
  });

  it("replicates bits on readout", () => {
    expect(expand565(65535)).toEqual(white);
    expect(expand565(pack565(255, 220, 100))).toEqual([255, 223, 99]);
  });
});

describe("framebuffer", () => {
  it("does not write offscreen or wrap a clipped rectangle into the next row", () => {
    const frame = screen();
    frame.setPixel(-1, 1, 0);
    frame.setPixel(SCREEN_WIDTH, 0, 0);
    expect(frame.getPixel(-1, 1)).toEqual(black);
    expect(frame.getPixel(0, 1)).toEqual(white);
    expect(frame.getPixel(SCREEN_WIDTH - 1, 0)).toEqual(white);

    frame.fillRect(SCREEN_WIDTH - 1, -1, 4, 3, 0xf800);
    expect(frame.getPixel(SCREEN_WIDTH - 1, 0)).toEqual([255, 0, 0]);
    expect(frame.getPixel(SCREEN_WIDTH - 1, 1)).toEqual([255, 0, 0]);
    expect(frame.getPixel(SCREEN_WIDTH - 1, 2)).toEqual(white);
    expect(frame.getPixel(0, 1)).toEqual(white);
    expect(frame.getPixel(0, SCREEN_HEIGHT)).toEqual(black);
  });

  it("draws negative extents up and left with half-open edges", () => {
    const frame = screen();
    frame.fillRect(3, 5, -4, -2, 0);
    expect(frame.getPixel(0, 3)).toEqual(black);
    expect(frame.getPixel(2, 4)).toEqual(black);
    expect(frame.getPixel(3, 4)).toEqual(white);
    expect(frame.getPixel(2, 5)).toEqual(white);
    frame.fillRect(4, 4, 4, 0, 0);
    expect(frame.getPixel(4, 4)).toEqual(white);
  });

  it("blends glyph alpha before quantizing and draws unknown characters as question marks", () => {
    const frame = screen();
    frame.drawString("A🧭?", 0, 0, 0xf800, 0x001f);
    const alpha = atob(atlas.glyphs.A);
    expect([...alpha].some((byte) => byte.charCodeAt(0) > 0 && byte.charCodeAt(0) < 255)).toBe(true);
    for (let y = 0; y < atlas.height; y++) {
      for (let x = 0; x < atlas.width; x++) {
        const opacity = alpha.charCodeAt(y * atlas.width + x);
        expect(frame.getPixel(x, y)).toEqual(expand565(pack565(opacity, 0, 255 - opacity)));
        expect(frame.getPixel(atlas.width + x, y)).toEqual(frame.getPixel(2 * atlas.width + x, y));
      }
    }
  });

  it("clips text cells instead of wrapping", () => {
    const frame = screen();
    frame.drawString("  ", SCREEN_WIDTH - 1, -17, 0xffff, 0);
    expect(frame.getPixel(SCREEN_WIDTH - 1, 0)).toEqual(black);
    expect(frame.getPixel(0, 1)).toEqual(white);
    expect(frame.getPixel(SCREEN_WIDTH - 1, 1)).toEqual(white);
  });
});

it("continues after a clipped line at the display origin", () => {
  const frame = screen();
  frame.drawString("A\nB", SCREEN_WIDTH + 1, 0, 0xffff, 0);
  expect(frame.getPixel(0, 18)).toEqual(black);
  expect(frame.getPixel(10, 18)).toEqual(white);
});
