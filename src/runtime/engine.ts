import { KEYS, type PyErrorInfo, type Result, type RunEvent } from "./contract.ts";
import { loadError, runtimeError } from "./errors.ts";
import { clearFrame, Framebuffer } from "./framebuffer.ts";
import { loadInterpreter, memoryLimitError } from "./memory.ts";
import { restriction } from "./restrictions.ts";
import { setupSource } from "./setup.ts";

export interface Clock {
  now(): number;
  sleep(ms: number): void;
}

export interface ByteOutput {
  write(byte: number): void;
  flush(): void;
}

interface EngineOptions {
  code: string;
  check?: string;
  seed: number;
  pixels: Uint8ClampedArray;
  keys: Int32Array;
  clock: Clock;
  shims: { kandinsky: string; ion: string; time: string };
  output: ((text: string) => void) | ByteOutput;
  backPressed?: () => boolean;
  onDraw?: () => void;
  onMemoryPeak?: (bytes: number) => void;
  wasmUrl?: string;
  budget?: { ms: number; calls: number };
}

interface EngineOutcome {
  cut: boolean;
  check?: Extract<RunEvent, { kind: "check" }>;
  checkError?: PyErrorInfo;
}

const ionConstants = Object.entries(KEYS).map(([name, value]) => `${name} = ${value}\n`).join("");

function textOutput(sink: (text: string) => void): ByteOutput {
  const decoder = new TextDecoder();
  const bytes: number[] = [];
  function flush() {
    if (!bytes.length) return;
    const text = decoder.decode(Uint8Array.from(bytes), { stream: true });
    bytes.length = 0;
    if (text) sink(text);
  }
  return {
    write(byte) {
      bytes.push(byte);
      if (byte === 10 || bytes.length >= 4096) flush();
    },
    flush,
  };
}

async function execute(options: EngineOptions): Promise<Result<EngineOutcome, PyErrorInfo>> {
  const { clock, keys, onDraw, shims } = options;
  clearFrame(options.pixels);
  const frame = new Framebuffer(options.pixels);
  const syntax = restriction(options.code, "runtime");
  if (syntax) {
    return { ok: false, error: {
      type: "SyntaxError", ...syntax,
      traceback: `  File "<stdin>", line ${syntax.line}\nSyntaxError: ${syntax.message}`,
    } };
  }

  const output = typeof options.output === "function" ? textOutput(options.output) : options.output;
  const write = (byte: Uint8Array) => output.write(byte[0]!);
  let mp: Awaited<ReturnType<typeof loadInterpreter>>;
  try {
    mp = await loadInterpreter({
      url: options.wasmUrl, heapsize: 1024 * 1024, linebuffer: false, stdout: write, stderr: write,
    });
  } catch (error) {
    return { ok: false, error: loadError(error) };
  }

  let start = 0;
  let calls = 0;
  let budget = options.budget;
  let lastFlush = -Infinity;
  let initialized = false;
  let interrupted = false;
  const cutoff = new Error("Virtual run budget reached");
  const uptime = 100 + ((options.seed >>> 0) % 9_900_001) / 1000;

  function takeBack(): boolean {
    if (!initialized || interrupted) return false;
    if (!(options.backPressed ? options.backPressed() : Atomics.load(keys, KEYS.KEY_BACK))) return false;
    interrupted = true;
    return true;
  }

  function poll(): void {
    if (takeBack()) mp._module._mp_sched_keyboard_interrupt();
    const now = performance.now();
    if (now - lastFlush >= 30) {
      output.flush();
      lastFlush = now;
    }
  }

  function checkBudget(): void {
    if (budget && (++calls >= budget.calls || clock.now() - start >= budget.ms)) throw cutoff;
  }

  function tick(): void {
    poll();
    checkBudget();
  }

  try {
    mp.registerJsModule("_pdp", {
      poll, tick,
      set_pixel(x: number, y: number, color: number) {
        tick();
        frame.setPixel(x, y, color);
        onDraw?.();
      },
      get_pixel(x: number, y: number) {
        tick();
        return frame.getPixel565(x, y);
      },
      fill_rect(x: number, y: number, w: number, h: number, color: number) {
        tick();
        frame.fillRect(x, y, w, h, color);
        onDraw?.();
      },
      draw_string(text: string, x: number, y: number, ink: number, paper: number) {
        tick();
        frame.drawString(text, x, y, ink, paper);
        onDraw?.();
      },
      keydown(key: number) {
        tick();
        return key !== KEYS.KEY_BACK && key >= 0 && key < keys.length && Atomics.load(keys, key) === 1;
      },
      sleep(ms: number) {
        output.flush();
        checkBudget();
        if (takeBack()) return true;
        const remaining = budget ? budget.ms - (clock.now() - start) : Infinity;
        clock.sleep(Math.min(ms, remaining));
        if (takeBack()) return true;
        if (ms >= remaining) throw cutoff;
        return false;
      },
      monotonic() {
        tick();
        return uptime + (clock.now() - start) / 1000;
      },
    });

    mp.FS.writeFile("/kandinsky.py", shims.kandinsky);
    mp.FS.writeFile("/ion.py", `${shims.ion}\n${ionConstants}`);
    mp.FS.writeFile("/_pdp_time.py", shims.time);
    mp.FS.writeFile("/_pdp_setup.py", setupSource);
    mp.runPython(`import _pdp_setup\n_pdp_setup.install(${options.seed >>> 0})\ndel _pdp_setup`);

    let cut = false;
    start = clock.now();
    initialized = true;
    try {
      mp.runPython(options.code);
    } catch (error) {
      if (error !== cutoff) throw error;
      cut = true;
    }
    output.flush();
    if (options.check === undefined) return { ok: true, value: { cut } };

    budget = undefined;
    try {
      mp.runPython("from kandinsky import get_pixel");
      mp.runPython(options.check);
      return { ok: true, value: { cut, check: { kind: "check", passed: true, message: "" } } };
    } catch (error) {
      if (error === memoryLimitError) throw error;
      const checkError = runtimeError(error);
      const message = checkError.type === "AssertionError" ? checkError.message : "";
      return { ok: true, value: { cut, check: { kind: "check", passed: false, message }, checkError } };
    }
  } catch (error) {
    if (error === memoryLimitError) {
      const message = memoryLimitError.message;
      return { ok: false, error: { type: "MemoryError", message, line: null, traceback: `MemoryError: ${message}` } };
    }
    return { ok: false, error: initialized ? runtimeError(error) : loadError(error) };
  } finally {
    options.onMemoryPeak?.(mp._module.HEAPU8.byteLength);
    output.flush();
  }
}

// The loader installs the proxy's current interpreter on globalThis in each realm.
let previousRun = Promise.resolve();
export function runEngine(options: EngineOptions): Promise<Result<EngineOutcome, PyErrorInfo>> {
  const run = previousRun.then(() => execute(options));
  previousRun = run.then(() => undefined, () => undefined);
  return run;
}
