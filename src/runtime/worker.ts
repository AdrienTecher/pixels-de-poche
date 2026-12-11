import wasmUrl from "@micropython/micropython-webassembly-pyscript/micropython.wasm?url";
import { type RunEvent, type RunOptions } from "./contract.ts";
import { runEngine } from "./engine.ts";
import kandinsky from "./shims/kandinsky.py?raw";
import ion from "./shims/ion.py?raw";
import time from "./shims/time.py?raw";

export interface WorkerRun {
  code: string;
  options: RunOptions;
  pixels: SharedArrayBuffer;
  control: SharedArrayBuffer;
  keys: SharedArrayBuffer;
}

export type WorkerEvent =
  | Extract<RunEvent, { kind: "output" }>
  | { kind: "finish"; outcome?: Extract<RunEvent, { kind: "error" | "check" }> };

const worker = self as DedicatedWorkerGlobalScope;

worker.addEventListener("message", async ({ data }: MessageEvent<WorkerRun>) => {
  const control = new Int32Array(data.control);
  const waitSlot = new Int32Array(new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT));
  let buffered = "";
  let lastFlush = -Infinity;

  function send(event: WorkerEvent): void {
    worker.postMessage(event);
  }

  function flush(): void {
    if (!buffered) return;
    send({ kind: "output", text: buffered });
    buffered = "";
    lastFlush = performance.now();
  }

  const result = await runEngine({
    code: data.code,
    check: data.options.check,
    pixels: new Uint8ClampedArray(data.pixels),
    keys: new Int32Array(data.keys),
    shims: { kandinsky, ion, time },
    wasmUrl,
    seed: Date.now(),
    clock: {
      now: () => performance.now(),
      sleep: (ms) => {
        flush();
        Atomics.wait(waitSlot, 0, 0, ms);
      },
    },
    onDraw: () => Atomics.add(control, 0, 1),
    output: (text) => {
      buffered += text;
      if (buffered.length >= 16_384 || performance.now() - lastFlush >= 16) flush();
    },
  });

  flush();
  send({
    kind: "finish",
    outcome: result.ok ? result.value.check : { kind: "error", error: result.error },
  });
}, { once: true });
