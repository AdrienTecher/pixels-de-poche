import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { blank, drawingCode, drawingFromCode, isDrawing, mascot, paintLine, palette } from "../../src/ui/drawing.ts";
import { play } from "./play.ts";

describe("drawing a character", () => {
  it("only lets the eight palette indices reach Python strings", () => {
    for (const invalid of ["", "8".repeat(64), blank + "\n", blank.slice(1), "\"; pass #", null, []]) {
      expect(isDrawing(invalid)).toBe(false);
      if (typeof invalid === "string") expect(() => drawingCode(invalid)).toThrow();
    }
    expect(isDrawing(mascot)).toBe(true);
    expect(drawingCode(mascot)).toContain('"13133131"');
  });

  it("connects sparse samples in either direction and erases with index zero", () => {
    expect(paintLine(blank, 2, 2, 4)).toBe("004" + blank.slice(3));
    const line = paintLine(blank, 0, 63, 5);
    expect(line).toBe("500000000".repeat(7) + "5");
    expect(paintLine(line, 63, 0, 0)).toBe(blank);
    expect(paintLine(blank, 3, 59, 2)).toBe("00020000".repeat(8));
    expect(paintLine(blank, 7, 0, 1)).toBe("11111111" + blank.slice(8));
  });

  it("recovers only eight literal rows when a pupil reopens or edits a drawing", () => {
    const source = drawingCode(mascot);
    expect(drawingFromCode(source)).toBe(mascot);
    expect(drawingFromCode(drawingCode(blank))).toBe(blank);
    const edit = source.replace('"00055000"', "'60055000'");
    expect(drawingFromCode(edit)).toBe("6" + mascot.slice(1));
    for (const invalid of ["88888888", "123", '1" + "2345678', "77777777\n", "012345678"]) {
      expect(drawingFromCode(source.replace("00055000", invalid))).toBeUndefined();
    }
    expect(drawingFromCode(source + source)).toBeUndefined();
    expect(drawingFromCode(source.replace('"00055000",', ""))).toBeUndefined();
    expect(drawingFromCode(source.replace('"00055000",', '"00055000"'))).toBeUndefined();
    expect(drawingFromCode(source.replace("dessin =", "# dessin ="))).toBeUndefined();
  });

  it("reproduces all 64 squares in the actual MicroPython framebuffer", async () => {
    const pattern = "0123456776543210".repeat(4);
    const { frame, cut } = await play(drawingCode(pattern), { ms: 100, keys: [], seed: 1 });
    expect(cut).toBe(true);
    for (const [i, index] of Array.from(pattern).entries()) {
      const x = 144 + (i % 8) * 4;
      const y = 95 + Math.floor(i / 8) * 4;
      expect(frame.getPixel(x, y)).toEqual(palette[Number(index)]);
      expect(frame.getPixel(x + 3, y + 3)).toEqual(palette[Number(index)]);
    }
  });

  it.each([
    ["KEY_RIGHT", "KEY_DOWN", 288, 190],
    ["KEY_LEFT", "KEY_UP", 0, 0],
  ] as const)("moves diagonally with %s and %s and stops at the last full square", async (xKey, yKey, x, y) => {
    const { frame } = await play(drawingCode("6".repeat(64)), {
      ms: 3000, seed: 1, keys: [
        { at: 0, key: xKey, down: true },
        { at: 0, key: yKey, down: true },
      ],
    });
    expect(frame.getPixel(160, 111)).toEqual(palette[0]);
    expect(frame.getPixel(x, y)).toEqual(palette[6]);
    expect(frame.getPixel(x + 31, y + 31)).toEqual(palette[6]);
    expect(frame.getPixel(x === 0 ? 32 : x - 1, y)).toEqual(palette[0]);
  });

  it("still runs the original lighthouse animation", async () => {
    const code = readFileSync(new URL("../../src/ui/demo.py", import.meta.url), "utf8");
    const { frame, cut } = await play(code, { ms: 1300, seed: 1, keys: [] });
    expect(cut).toBe(true);
    expect(frame.getPixel(0, 0)).toEqual([41, 48, 123]);
    expect(frame.getPixel(125, 75)).toEqual([255, 219, 115]);
  });
});
