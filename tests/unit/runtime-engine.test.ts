import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { KEYS, KEY_SLOTS } from "../../src/runtime/contract.ts";
import { runEngine } from "../../src/runtime/engine.ts";
import { parsePythonError } from "../../src/runtime/errors.ts";
import { FRAME_BYTES, Framebuffer } from "../../src/runtime/framebuffer.ts";
import { createRuntime } from "../../src/runtime/index.ts";

function source(name: string): string {
  return readFileSync(new URL(`../../src/runtime/shims/${name}.py`, import.meta.url), "utf8");
}

const shims = { kandinsky: source("kandinsky"), ion: source("ion"), time: source("time") };

function inputs() {
  const pixels = new Uint8ClampedArray(FRAME_BYTES);
  const keys = new Int32Array(KEY_SLOTS);
  let now = 0;
  const output: string[] = [];
  return {
    output,
    frame: new Framebuffer(pixels),
    options: {
      pixels, keys, shims,
      seed: 1,
      clock: { now: () => now, sleep: (ms: number) => { now += ms; } },
      output: (text: string) => output.push(text),
    },
  };
}

describe("Python errors", () => {
  it("parses a syntax error with a frame lacking a function name", () => {
    const traceback = 'Traceback (most recent call last):\n  File "<stdin>", line 2\nSyntaxError: invalid syntax\n';
    expect(parsePythonError(traceback)).toEqual({
      type: "SyntaxError", line: 2, message: "invalid syntax", traceback,
    });
  });

  it("uses the last pupil frame and preserves a multiline message", () => {
    const traceback = [
      "Traceback (most recent call last):",
      '  File "<stdin>", line 9, in <module>',
      '  File "<stdin>", line 3, in f',
      '  File "kandinsky.py", line 7, in _type_error',
      "TypeError: first line",
      "second line",
      "",
    ].join("\n");
    expect(parsePythonError(traceback)).toEqual({
      type: "TypeError", line: 3, message: "first line\nsecond line", traceback,
    });
  });

  it("handles exceptions without frames or messages", () => {
    expect(parsePythonError("KeyboardInterrupt\n")).toMatchObject({
      type: "KeyboardInterrupt", message: "", line: null,
    });
  });
});

describe("MicroPython engine", () => {
  it("cuts a nested sleeping loop at the virtual budget and checks its final globals", async () => {
    const { options, frame } = inputs();
    const result = await runEngine({
      ...options,
      code: [
        "from time import sleep, monotonic",
        "from kandinsky import set_pixel",
        "assert isinstance(monotonic(), float)",
        "count = 0",
        "def loop():",
        "    global count",
        "    while True:",
        "        set_pixel(count, 0, 'blue')",
        "        count += 1",
        "        sleep(.1)",
        "loop()",
      ].join("\n"),
      check: "assert count == 3\nassert .249 < monotonic() < .251",
      budget: { ms: 250, calls: 100 },
    });
    expect(result).toEqual({ ok: true, value: { cut: true, check: { kind: "check", passed: true, message: "" } } });
    expect(options.clock.now()).toBe(250);
    expect(frame.getPixel(2, 0)).toEqual([0, 0, 248]);
    expect(frame.getPixel(3, 0)).toEqual([248, 252, 248]);
  });

  it("cuts a zero-time loop at the shim call limit", async () => {
    const { options } = inputs();
    const result = await runEngine({
      ...options,
      code: "from time import monotonic\nwhile True:\n    monotonic()",
      budget: { ms: 500, calls: 8 },
    });
    expect(result).toEqual({ ok: true, value: { cut: true } });
    expect(options.clock.now()).toBe(0);
  });

  it("exports all key constants and reads changes while running", async () => {
    const { options, output } = inputs();
    options.keys[KEYS.KEY_LEFT] = 1;
    const constants = Object.entries(KEYS).map(([name, value]) => `assert ion.${name} == ${value}`);
    const result = await runEngine({
      ...options,
      clock: {
        ...options.clock,
        sleep: (ms) => {
          options.clock.sleep(ms);
          options.keys[KEYS.KEY_LEFT] = 0;
          options.keys[KEYS.KEY_EXE] = 1;
        },
      },
      code: [
        "import ion, time",
        ...constants,
        "print(ion.keydown(ion.KEY_LEFT), ion.keydown(ion.KEY_EXE), ion.keydown(2**32))",
        "time.sleep(.01)",
        "print(ion.keydown(ion.KEY_LEFT), ion.keydown(ion.KEY_EXE))",
      ].join("\n"),
    });
    expect(result.ok).toBe(true);
    expect(output.join("")).toBe("True False False\nFalse True\n");
  });

  it("accepts every color form, handles large coordinates and reports bad colors as Python TypeErrors", async () => {
    const { options, frame } = inputs();
    const result = await runEngine({
      ...options,
      code: [
        "from kandinsky import *",
        "assert color(-1, 255, 10**30) == (0, 255, 255)",
        "set_pixel(0, 0, color(255, 255, 255))",
        "set_pixel(2**32, 0, 'red')",
        "assert get_pixel(2**32, 0) == (0, 0, 0)",
        "assert get_pixel(0, 0) == (248, 252, 248)",
        "fill_rect(10**30, 2, 1 - 10**30, 1, [255, 0, 0])",
        "draw_string(' ', 0, 3, background='#123456')",
        "try:",
        "    set_pixel(0, 0, 'chartreuse')",
        "except TypeError:",
        "    pass",
        "else:",
        "    raise AssertionError('invalid color accepted')",
        "draw_string('?', 0, 40)",
      ].join("\n"),
    });
    expect(result.ok).toBe(true);
    expect(frame.getPixel(1, 2)).toEqual([248, 0, 0]);
    expect(frame.getPixel(0, 3)).toEqual([16, 52, 80]);
    expect(frame.getPixel(0, 40)).toEqual([248, 252, 248]);
  });

  it.each([
    ["assert value == 12", { passed: true, message: "" }],
    ["assert value == 13, 'Il manque un point.'", { passed: false, message: "Il manque un point." }],
    ["raise ValueError('inattendu')", { passed: false, message: "inattendu" }],
  ])("returns the check result for %s", async (check, expected) => {
    const { options, output } = inputs();
    const result = await runEngine({ ...options, code: "value = 12\nprint('é', end='')", check });
    expect(output.join("")).toBe("é");
    expect(result).toMatchObject({ ok: true, value: { check: { kind: "check", ...expected } } });
  });

  it("reports the pupil's actual error line and skips the check", async () => {
    const { options, output } = inputs();
    const result = await runEngine({
      ...options,
      code: "print('first')\ndef f():\n    missing()\nf()",
      check: "print('should not run')",
    });
    expect(output.join("")).toBe("first\n");
    expect(result).toMatchObject({ ok: false, error: { type: "NameError", line: 3 } });
  });

  it("reports missing cross-origin isolation", () => {
    expect(createRuntime()).toEqual({ ok: false, error: "not-isolated" });
  });
});
