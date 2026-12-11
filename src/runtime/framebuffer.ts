import { SCREEN_HEIGHT, SCREEN_WIDTH } from "./contract.ts";
import { expand565, pack565, type RGB } from "./colors.ts";
import atlas from "./font/atlas.json" with { type: "json" };

export const FRAME_BYTES = SCREEN_WIDTH * SCREEN_HEIGHT * 4;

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

export function clearFrame(pixels: Uint8ClampedArray): void {
  pixels.fill(255);
}

export class Framebuffer {
  readonly pixels: Uint8ClampedArray;
  private readonly colors = new Uint16Array(SCREEN_WIDTH * SCREEN_HEIGHT);

  constructor(pixels: Uint8ClampedArray) {
    this.pixels = pixels;
    for (let i = 0; i < this.colors.length; i++) {
      const n = i * 4;
      this.colors[i] = pack565(pixels[n]!, pixels[n + 1]!, pixels[n + 2]!);
    }
  }

  setPixel(x: number, y: number, color: number): void {
    if (!onScreen(x, y)) return;
    this.colors[y * SCREEN_WIDTH + x] = color;
    this.pixels.set([...expand565(color), 255], offset(x, y));
  }

  getPixel565(x: number, y: number): number {
    return onScreen(x, y) ? this.colors[y * SCREEN_WIDTH + x]! : 0;
  }

  getPixel(x: number, y: number): RGB {
    if (!onScreen(x, y)) return [0, 0, 0];
    const i = offset(x, y);
    return [this.pixels[i]!, this.pixels[i + 1]!, this.pixels[i + 2]!];
  }

  fillRect(x: number, y: number, width: number, height: number, color: number): void {
    const left = Math.max(0, Math.min(x, x + width));
    const right = Math.min(SCREEN_WIDTH, Math.max(x, x + width));
    const top = Math.max(0, Math.min(y, y + height));
    const bottom = Math.min(SCREEN_HEIGHT, Math.max(y, y + height));
    if (left >= right) return;
    const [red, green, blue] = expand565(color);
    for (let row = top; row < bottom; row++) {
      this.colors.fill(color, row * SCREEN_WIDTH + left, row * SCREEN_WIDTH + right);
      const end = offset(right, row);
      for (let i = offset(left, row); i < end; i += 4) {
        this.pixels[i] = red;
        this.pixels[i + 1] = green;
        this.pixels[i + 2] = blue;
        this.pixels[i + 3] = 255;
      }
    }
  }

  drawString(text: string, x: number, y: number, ink: number, paper: number): void {
    const glyphs = loadGlyphs();
    const foreground = expand565(ink);
    const background = expand565(paper);
    for (const char of text) {
      if (char === "\0" || y >= SCREEN_HEIGHT) break;
      if (char === "\n") {
        x = 0;
        y += atlas.height;
        continue;
      }
      if (char === "\r") continue;
      if (char === "\t") {
        x += 4 * atlas.width;
        continue;
      }
      const glyph = glyphs.get(char) ?? glyphs.get("?")!;
      for (let row = Math.max(0, -y); row < Math.min(atlas.height, SCREEN_HEIGHT - y); row++) {
        for (let col = Math.max(0, -x); col < Math.min(atlas.width, SCREEN_WIDTH - x); col++) {
          const alpha = glyph[row * atlas.width + col]!;
          const color = pack565(
            blend(foreground[0], background[0], alpha),
            blend(foreground[1], background[1], alpha),
            blend(foreground[2], background[2], alpha),
          );
          this.setPixel(x + col, y + row, color);
        }
      }
      x += atlas.width;
    }
  }
}
