import {
  KEYS, KEY_SLOTS,
  type KeyCode,
  type RunEvent,
  type RunOptions,
  type Runtime,
} from "./contract.ts";
import { loadError, runtimeError } from "./errors.ts";
import { clearFrame, FRAME_BYTES } from "./framebuffer.ts";
import { outputBuffer, outputReader } from "./output.ts";
import type { WorkerEvent, WorkerRun } from "./worker.ts";

function newFrame(generation: number) {
  const pixels = new Uint8ClampedArray(new SharedArrayBuffer(FRAME_BYTES));
  const control = new Int32Array(new SharedArrayBuffer(2 * Int32Array.BYTES_PER_ELEMENT));
  clearFrame(pixels);
  Atomics.store(control, 0, generation);
  const output = outputBuffer();
  return { pixels, control, output, drain: outputReader(output) };
}

export function createHost(): Runtime {
  const keys = new Int32Array(new SharedArrayBuffer(KEY_SLOTS * Int32Array.BYTES_PER_ELEMENT));
  const listeners = new Set<(event: RunEvent) => void>();
  const pending: (() => void)[] = [];
  let dispatching = false;
  let frame = newFrame(0);
  let worker: Worker | undefined;
  let request = 0;
  let disposed = false;

  function dispatch(deliver: () => void): void {
    pending.push(deliver);
    if (dispatching) return;
    dispatching = true;
    try {
      while (pending.length) pending.shift()!();
    } finally {
      dispatching = false;
    }
  }

  function emit(...events: RunEvent[]): void {
    dispatch(() => {
      for (const event of events) {
        for (const listener of [...listeners]) {
          if (!listeners.has(listener)) continue;
          try {
            listener(event);
          } catch (error) {
            queueMicrotask(() => { throw error; });
          }
        }
      }
    });
  }

  function stopCurrent(): void {
    if (!worker) return;
    const current = worker;
    worker = undefined;
    current.terminate();
    const text = frame.drain(true);
    const exit = { kind: "exit", reason: "stopped" } as const;
    if (text) emit({ kind: "output", text }, exit);
    else emit(exit);
  }

  return {
    run(code: string, options: RunOptions = {}): void {
      if (disposed) return;
      const requested = ++request;
      stopCurrent();
      if (request !== requested) return;
      frame = newFrame(Atomics.load(frame.control, 0) + 1);

      let current: Worker;
      try {
        current = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
      } catch (error) {
        emit({ kind: "error", error: loadError(error) }, { kind: "exit", reason: "error" });
        return;
      }
      worker = current;

      function finish(outcome?: Extract<RunEvent, { kind: "error" | "check" }>): void {
        if (worker !== current) return;
        worker = undefined;
        current.terminate();
        const exit = { kind: "exit", reason: outcome?.kind === "error" ? "error" : "done" } as const;
        const events: RunEvent[] = [];
        const text = frame.drain(true);
        if (text) events.push({ kind: "output", text });
        if (outcome) events.push(outcome);
        emit(...events, exit);
      }

      current.onmessage = ({ data }: MessageEvent<WorkerEvent>) => {
        if (worker !== current) return;
        if (data.kind === "output") {
          const text = frame.drain();
          if (text) emit({ kind: "output", text });
        } else finish(data.outcome);
      };
      current.onerror = (event) => {
        event.preventDefault();
        finish({ kind: "error", error: loadError(event.message) });
      };
      current.onmessageerror = () => {
        finish({ kind: "error", error: runtimeError("Could not read the runtime worker message") });
      };

      try {
        current.postMessage({
          code, options, output: frame.output, pixels: frame.pixels.buffer, control: frame.control.buffer, keys: keys.buffer,
        } satisfies WorkerRun);
      } catch (error) {
        finish({ kind: "error", error: runtimeError(error) });
      }
    },
    stop(): void {
      request++;
      stopCurrent();
    },
    setKey(key: KeyCode, down: boolean): void {
      const previous = Atomics.exchange(keys, key, down ? 1 : 0);
      if (worker && key === KEYS.KEY_BACK && down && previous === 0) {
        Atomics.store(frame.control, 1, 1);
        Atomics.notify(frame.control, 1);
      }
    },
    releaseAllKeys(): void {
      for (let key = 0; key < keys.length; key++) Atomics.store(keys, key, 0);
    },
    readFrame() {
      return { pixels: frame.pixels, generation: Atomics.load(frame.control, 0) };
    },
    on(listener) {
      if (!disposed) listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    get running() {
      return worker !== undefined;
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      request++;
      stopCurrent();
      dispatch(() => listeners.clear());
    },
  };
}
