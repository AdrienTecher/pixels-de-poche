import wasmUrl from "@micropython/micropython-webassembly-pyscript/micropython.wasm?url";
import { type RunEvent, type RunOptions } from "./contract.ts";
import { runEngine } from "./engine.ts";
import { outputWriter } from "./output.ts";
import kandinsky from "./shims/kandinsky.py?raw";
import ion from "./shims/ion.py?raw";
import time from "./shims/time.py?raw";

export interface WorkerRun {
  code: string;
  options: RunOptions;
  pixels: SharedArrayBuffer;
  control: SharedArrayBuffer;
  keys: SharedArrayBuffer;
  output: SharedArrayBuffer;
}

export type WorkerEvent =
  | { kind: "output" }
  | { kind: "finish"; outcome?: Extract<RunEvent, { kind: "error" | "check" }> };

const worker = self as DedicatedWorkerGlobalScope;

worker.addEventListener("message", async ({ data }: MessageEvent<WorkerRun>) => {
  const control = new Int32Array(data.control);
  const send = (event: WorkerEvent) => worker.postMessage(event);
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
      sleep: (ms) => { Atomics.wait(control, 1, 0, ms); },
    },
    backPressed: () => Atomics.exchange(control, 1, 0) === 1,
    onDraw: () => Atomics.add(control, 0, 1),
    output: outputWriter(data.output, () => send({ kind: "output" })),
  });
  send({ kind: "finish", outcome: result.ok ? result.value.check : { kind: "error", error: result.error } });
}, { once: true });
