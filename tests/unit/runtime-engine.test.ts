import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { KEYS, KEY_SLOTS } from "../../src/runtime/contract.ts";
import { runEngine } from "../../src/runtime/engine.ts";
import { parsePythonError } from "../../src/runtime/errors.ts";
import { FRAME_BYTES, Framebuffer } from "../../src/runtime/framebuffer.ts";
import { createRuntime } from "../../src/runtime/index.ts";
import { restriction } from "../../src/runtime/restrictions.ts";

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
        "start = monotonic()\nassert isinstance(start, float)",
        "count = 0",
        "def loop():",
        "    global count",
        "    while True:",
        "        set_pixel(count, 0, 'blue')",
        "        count += 1",
        "        sleep(.1)",
        "loop()",
      ].join("\n"),
      check: "assert count == 3\nassert .249 < monotonic() - start < .251",
      budget: { ms: 250, calls: 100 },
    });
    expect(result).toEqual({ ok: true, value: { cut: true, check: { kind: "check", passed: true, message: "" } } });
    expect(options.clock.now()).toBe(250);
    expect(frame.getPixel(2, 0)).toEqual([0, 0, 255]);
    expect(frame.getPixel(3, 0)).toEqual([255, 255, 255]);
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
        "print(ion.keydown(ion.KEY_LEFT), ion.keydown(ion.KEY_EXE), ion.keydown(1000))",
        "time.sleep(.01)",
        "print(ion.keydown(ion.KEY_LEFT), ion.keydown(ion.KEY_EXE))",
      ].join("\n"),
    });
    expect(result.ok).toBe(true);
    expect(output.join("")).toBe("True False False\nFalse True\n");
  });

  it("reports coordinate and extent overflow before narrowing values", async () => {
    for (const call of ["set_pixel(2**40, 0, 'red')", "get_pixel(-(2**30)-1, 0)",
      "fill_rect(0,0,2**30,1,'r')", "draw_string('a',0,2**32)"]) {
      const result = await runEngine({ ...inputs().options, code: "from kandinsky import *\n" + call });
      expect(result).toMatchObject({ ok: false, error: { type: "OverflowError", line: 2 } });
    }
  });

  it.each([
    ["assert value == 12", { passed: true, message: "" }],
    ["assert value == 13, 'Il manque un point.'", { passed: false, message: "Il manque un point." }],
    ["raise ValueError('inattendu')", { passed: false, message: "" }],
  ])("returns the check result for %s", async (check, expected) => {
    const { options, output } = inputs();
    const result = await runEngine({ ...options, code: "value = 12\nprint('é', end='')", check });
    expect(output.join("")).toBe("é");
    if (check.includes("ValueError")) expect(result).toMatchObject({ value: { checkError: { traceback: expect.stringContaining("ValueError: inattendu") } } });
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

  it("round trips all firmware colour forms and displays the same bytes", async () => {
    const { options } = inputs();
    const result = await runEngine({ ...options, code: [
      "from kandinsky import *",
      "assert color(255, 220, 100) == (255, 223, 99)",
      "assert color([255, 220, 100]) == color(255, 220, 100)",
      "assert color((255.9, 220.1, 100.9)) == color('#ffdc64')",
      "assert color(256, -1, 257) == (0, 255, 0)",
      "assert color('0.5') == (123, 125, 123)",
      "for short, name in zip('brgykw', ('blue','red','green','yellow','black','white')):",
      "    assert color(short) == color(name)",
      "for name, hexcode in (('green','#50c102'),('gray','#a7a7a7'),('grey','#a7a7a7'),('magenta','#ff0588'),('cyan','#00ffff'),('brown','#8d7350'),('orange','#fe871f'),('pink','#ff99aa'),('purple','#6e2d79')):",
      "    assert color(name) == color(hexcode)",
      "for bad in ('rouge', '#abc', '#qqqqqq', '1.1'):",
      "    try: color(bad)",
      "    except ValueError: pass",
      "    else: raise AssertionError(bad)",
      "for bad in (12, (1,2), (1,2,'3')):",
      "    try: color(bad)",
      "    except TypeError: pass",
      "    else: raise AssertionError(bad)",
      "c = color(255, 220, 100)",
      "set_pixel(0, 0, c)",
      "assert get_pixel(0, 0) == c",
    ].join("\n") });
    expect(result.ok).toBe(true);
    expect([...options.pixels.slice(0, 4)]).toEqual([255, 223, 99, 255]);
  });

  it("clamps waits and starts the clock at a reproducible uptime", async () => {
    const code = [
      "from time import *", "start = monotonic()", "assert 100 <= start <= 10000",
      "sleep(float('nan'))", "sleep(-1)", "assert monotonic() == start",
      "sleep(float('inf'))", "print(start)",
    ].join("\n");
    const first = inputs(), second = inputs();
    for (const run of [first, second]) {
      expect((await runEngine({ ...run.options, code })).ok).toBe(true);
      expect(run.options.clock.now()).toBe(2147483647);
    }
    expect(first.output).toEqual(second.output);
  });

  it.each(["set_pixel(x=1,y=2,color='b')", "get_pixel(x=1,y=2)", "fill_rect(0,0,1,1,color='r')",
    "draw_string('a',0,0,background='b')", "color(r=2,g=4,b=5)", "keydown(key=0)", "sleep(seconds=0)"])(
    "requires positional arguments for %s", async (call) => {
      const result = await runEngine({ ...inputs().options, code: "from kandinsky import *\nfrom ion import *\nfrom time import *\n" + call });
      expect(result).toMatchObject({ ok: false, error: { type: "TypeError", line: 4 } });
    });

  it("loads the check helper only after pupil code", async () => {
    const result = await runEngine({ ...inputs().options,
      code: "import kandinsky as k\nassert 'get_pixel' not in globals()\nk.set_pixel(1,2,'red')",
      check: "assert get_pixel(1,2) == (255,0,0)" });
    expect(result).toMatchObject({ ok: true, value: { check: { passed: true } } });
  });

  it("rejects f-strings at their source line and permits assignment expressions", async () => {
    const result = await runEngine({ ...inputs().options, code: "x = 5\nprint(f'value {x}')" });
    expect(result).toMatchObject({ ok: false, error: { type: "SyntaxError", line: 2, message: expect.stringContaining("f-string") } });
    expect((await runEngine({ ...inputs().options, code: "s = \"f'x'\"\nif (v := 1): assert v == 1" })).ok).toBe(true);
  });

  it("guards actual imports including cached and dynamic modules", async () => {
    const result = await runEngine({ ...inputs().options, code: [
      "import cmath, math, random, kandinsky, ion, time",
      "for name in 'sys os json re collections struct array gc js uasyncio io select _pdp'.split():",
      "    try: __import__(name)", "    except ImportError: pass", "    else: raise AssertionError(name)",
      "for name in 'turtle matplotlib.pyplot numpy ulab'.split():",
      "    try: __import__(name)", "    except ImportError as e: assert 'on this page' in str(e)", "    else: raise AssertionError(name)",
      "try: import sys", "except ImportError: pass", "else: raise AssertionError('sys')",
    ].join("\n") });
    expect(result).toMatchObject({ ok: true });
  });

  it("reports unavailable console input", async () => {
    const result = await runEngine({ ...inputs().options, code: "input('Score?')" });
    expect(result).toMatchObject({ ok: false, error: { line: 1, message: expect.stringContaining("input") } });
  });

  it("bounds discarded lists and oversized single allocations, including code without shims", async () => {
    for (const code of ["for i in range(50000): x = [0] * 320", "x = [0] * 20000000"]) {
      let peak = 0;
      const { instantiate, instantiateStreaming } = WebAssembly;
      const result = await runEngine({ ...inputs().options, code, onMemoryPeak: bytes => { peak = bytes; } });
      expect(result).toMatchObject({ ok: false, error: { type: "MemoryError" } });
      expect(peak).toBeGreaterThan(0);
      expect(peak).toBeLessThanOrEqual(64 * 1024 * 1024);
      expect(WebAssembly.instantiate).toBe(instantiate);
      expect(WebAssembly.instantiateStreaming).toBe(instantiateStreaming);
    }
    expect((await runEngine({ ...inputs().options, code: "assert 2 + 2 == 4" })).ok).toBe(true);
  });

  it("keeps the assignment-expression rule specific to lesson authoring", () => {
    const walrus = "if (x := 2): print(x)";
    expect(restriction(walrus, "runtime")).toBeUndefined();
    expect(restriction(walrus, "lesson")?.message).toContain(":=");
    for (const context of ["runtime", "lesson"] as const) {
      expect(restriction("s = 'f-strings and :='\n# f'{x}'", context)).toBeUndefined();
      expect(restriction("s = Fr'''{x}'''", context)?.message).toContain("f-string");
    }
  });

  it("reports missing cross-origin isolation", () => {
    expect(createRuntime()).toEqual({ ok: false, error: "not-isolated" });
  });
});
