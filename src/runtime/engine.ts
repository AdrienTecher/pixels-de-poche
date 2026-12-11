import { loadMicroPython } from "@micropython/micropython-webassembly-pyscript";
import { parseColor } from "./colors.ts";
import { KEYS, KEY_SLOTS, type PyErrorInfo, type Result, type RunEvent } from "./contract.ts";
import { runtimeError } from "./errors.ts";
import { clearFrame, Framebuffer } from "./framebuffer.ts";

export interface Clock {
  now(): number;
  sleep(ms: number): void;
}

interface EngineOptions {
  code: string;
  check?: string;
  seed: number;
  pixels: Uint8ClampedArray;
  keys: Int32Array;
  clock: Clock;
  shims: { kandinsky: string; ion: string; time: string };
  output: (text: string) => void;
  onDraw?: () => void;
  wasmUrl?: string;
  budget?: { ms: number; calls: number };
}

interface EngineOutcome {
  cut: boolean;
  check?: Extract<RunEvent, { kind: "check" }>;
}

const ionConstants = Object.entries(KEYS).map(([name, value]) => `${name} = ${value}\n`).join("");
const decoder = new TextDecoder();

function colorFromComponents(red: unknown, green: unknown, blue: unknown) {
  return parseColor(typeof red === "string" ? red : [red, green, blue]);
}

async function execute(options: EngineOptions): Promise<Result<EngineOutcome, PyErrorInfo>> {
  const { clock, keys, output, onDraw, budget, shims } = options;
  const frame = new Framebuffer(options.pixels);
  clearFrame(options.pixels);

  let start = 0;
  let calls = 0;
  let programBudget = budget;
  // Escape the interpreter immediately so the check sees the frame and globals at the cutoff.
  const cutoff = new Error("Virtual run budget reached");

  function tick(): void {
    if (programBudget && (++calls >= programBudget.calls || clock.now() - start >= programBudget.ms)) {
      throw cutoff;
    }
  }

  try {
    const mp = await loadMicroPython({
      url: options.wasmUrl,
      heapsize: 1024 * 1024,
      linebuffer: true,
      stdout: (line) => output(line + "\n"),
      stderr: (line) => output(line + "\n"),
    });
    mp.registerJsModule("_pdp", {
      tick,
      set_pixel(x: number, y: number, r: unknown, g: unknown, b: unknown): boolean {
        tick();
        const color = colorFromComponents(r, g, b);
        if (!color.ok) return false;
        frame.setPixel(x, y, color.value);
        onDraw?.();
        return true;
      },
      get_pixel(x: number, y: number) {
        tick();
        return frame.getPixel(x, y);
      },
      fill_rect(x: number, y: number, w: number, h: number, r: unknown, g: unknown, b: unknown): boolean {
        tick();
        const color = colorFromComponents(r, g, b);
        if (!color.ok) return false;
        frame.fillRect(x, y, w, h, color.value);
        onDraw?.();
        return true;
      },
      draw_string(
        text: string, x: number, y: number,
        r: unknown, g: unknown, b: unknown, br: unknown, bg: unknown, bb: unknown,
      ): boolean {
        tick();
        const foreground = colorFromComponents(r, g, b);
        const background = colorFromComponents(br, bg, bb);
        if (!foreground.ok || !background.ok) return false;
        frame.drawString(text, x, y, foreground.value, background.value);
        onDraw?.();
        return true;
      },
      keydown(key: number): boolean {
        tick();
        return key >= 0 && key < keys.length && Atomics.load(keys, key) === 1;
      },
      sleep(seconds: number): void {
        tick();
        const ms = seconds * 1000;
        if (programBudget) {
          const remaining = programBudget.ms - (clock.now() - start);
          if (ms >= remaining) {
            clock.sleep(remaining);
            throw cutoff;
          }
        }
        clock.sleep(ms);
      },
      monotonic(): number {
        tick();
        return (clock.now() - start) / 1000;
      },
    });

    mp.FS.writeFile("/kandinsky.py", shims.kandinsky);
    mp.FS.writeFile("/ion.py", `${shims.ion}\n_KEY_SLOTS = ${KEY_SLOTS}\n${ionConstants}`);
    mp.FS.writeFile("/_pdp_time.py", shims.time);
    mp.FS.writeFile("/_pdp_setup.py", [
      "import sys, random, _pdp_time",
      "sys.modules['time'] = _pdp_time",
      `random.seed(${options.seed >>> 0})`,
    ].join("\n"));
    mp.runPython("import _pdp_setup\ndel _pdp_setup");

    function flushOutput(): void {
      // The pinned loader holds an unterminated line until it sees a newline.
      for (const buffer of [mp._module._stdoutBuffer, mp._module._stderrBuffer]) {
        if (buffer.length === 0) continue;
        output(decoder.decode(Uint8Array.from(buffer)));
        buffer.length = 0;
      }
    }

    let cut = false;
    start = clock.now();
    try {
      mp.runPython(options.code);
    } catch (error) {
      if (error !== cutoff) return { ok: false, error: runtimeError(error) };
      cut = true;
    } finally {
      flushOutput();
    }

    if (options.check === undefined) return { ok: true, value: { cut } };

    // Golden checks run against the final solution state, including a budget cutoff.
    programBudget = undefined;
    let check: EngineOutcome["check"];
    try {
      mp.runPython(options.check);
      check = { kind: "check", passed: true, message: "" };
    } catch (error) {
      check = { kind: "check", passed: false, message: runtimeError(error).message };
    } finally {
      flushOutput();
    }
    return { ok: true, value: { cut, check } };
  } catch (error) {
    return { ok: false, error: runtimeError(error) };
  }
}

// The loader installs the proxy's current interpreter on globalThis in each realm.
let previousRun = Promise.resolve();
export function runEngine(options: EngineOptions): Promise<Result<EngineOutcome, PyErrorInfo>> {
  const run = previousRun.then(() => execute(options));
  previousRun = run.then(() => undefined, () => undefined);
  return run;
}
