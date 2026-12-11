import { SCREEN_HEIGHT, SCREEN_WIDTH } from "./contract.ts";
import { quantize, type RGB } from "./colors.ts";
import atlas from "./font/atlas.json" with { type: "json" };

export const FRAME_BYTES = SCREEN_WIDTH * SCREEN_HEIGHT * 4;

const BLACK: RGB = [0, 0, 0];
const WHITE: RGB = [248, 252, 248];
let glyphs: Map<string, Uint8Array> | undefined;

function loadGlyphs(): Map<string, Uint8Array> {
  return glyphs ??= new Map(Object.entries(atlas.glyphs).map(([char, base64]) =>
    [char, Uint8Array.from(atob(base64), (byte) => byte.charCodeAt(0))],
  ));
}

function offset(x: number, y: number): number {
  return (y * SCREEN_WIDTH + x) * 4;
}

function onScreen(x: number, y: number): boolean {
  return x >= 0 && x < SCREEN_WIDTH && y >= 0 && y < SCREEN_HEIGHT;
}

function blend(foreground: number, background: number, alpha: number): number {
  return Math.round((foreground * alpha + background * (255 - alpha)) / 255);
}

function paint(
  pixels: Uint8ClampedArray, left: number, top: number, right: number, bottom: number, [red, green, blue]: RGB,
): void {
  if (left >= right) return;
  for (let y = top; y < bottom; y++) {
    const rowEnd = offset(right, y);
    for (let i = offset(left, y); i < rowEnd; i += 4) {
      pixels[i] = red;
      pixels[i + 1] = green;
      pixels[i + 2] = blue;
      pixels[i + 3] = 255;
    }
  }
}

export function clearFrame(pixels: Uint8ClampedArray): void {
  paint(pixels, 0, 0, SCREEN_WIDTH, SCREEN_HEIGHT, WHITE);
}

export class Framebuffer {
  readonly pixels: Uint8ClampedArray;

  constructor(pixels: Uint8ClampedArray) {
    this.pixels = pixels;
  }

  setPixel(x: number, y: number, color: RGB): void {
    if (onScreen(x, y)) this.pixels.set([...quantize(color), 255], offset(x, y));
  }

  getPixel(x: number, y: number): RGB {
    if (!onScreen(x, y)) return BLACK;
    const i = offset(x, y);
    return [this.pixels[i]!, this.pixels[i + 1]!, this.pixels[i + 2]!];
  }

  fillRect(x: number, y: number, width: number, height: number, color: RGB): void {
    const oppositeX = x + width;
    const oppositeY = y + height;
    paint(
      this.pixels,
      Math.max(0, Math.min(x, oppositeX)),
      Math.max(0, Math.min(y, oppositeY)),
      Math.min(SCREEN_WIDTH, Math.max(x, oppositeX)),
      Math.min(SCREEN_HEIGHT, Math.max(y, oppositeY)),
      quantize(color),
    );
  }

  drawString(text: string, x: number, y: number, foreground: RGB, background: RGB): void {
    const firstRow = Math.max(0, -y);
    const lastRow = Math.min(atlas.height, SCREEN_HEIGHT - y);
    if (firstRow >= lastRow) return;

    const glyphs = loadGlyphs();
    const replacementGlyph = glyphs.get("?")!;
    for (const char of text) {
      if (x >= SCREEN_WIDTH) break;
      if (x + atlas.width > 0) {
        const glyph = glyphs.get(char) ?? replacementGlyph;
        const firstColumn = Math.max(0, -x);
        const lastColumn = Math.min(atlas.width, SCREEN_WIDTH - x);
        for (let row = firstRow; row < lastRow; row++) {
          for (let col = firstColumn; col < lastColumn; col++) {
            const alpha = glyph[row * atlas.width + col]!;
            const i = offset(x + col, y + row);
            this.pixels[i] = blend(foreground[0], background[0], alpha) & 0xf8;
            this.pixels[i + 1] = blend(foreground[1], background[1], alpha) & 0xfc;
            this.pixels[i + 2] = blend(foreground[2], background[2], alpha) & 0xf8;
            this.pixels[i + 3] = 255;
          }
        }
      }
      x += atlas.width;
    }
  }
}
