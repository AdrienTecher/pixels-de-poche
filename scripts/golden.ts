// Runs every lesson's starter and solution headless and pins the final frame.
// --update rewrites content/golden.json; --frames DIR also writes one PNG per lesson for review.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { Worker, parentPort, workerData } from "node:worker_threads";
import { parseLesson } from "../src/content/parse.ts";
import type { GoldenSpec, Lesson } from "../src/content/schema.ts";
import { KEYS, KEY_SLOTS, SCREEN_HEIGHT, SCREEN_WIDTH, type Result } from "../src/runtime/contract.ts";
import { runEngine } from "../src/runtime/engine.ts";
import { FRAME_BYTES } from "../src/runtime/framebuffer.ts";
import { encodePng } from "./png.ts";

const lessonsDir = new URL("../content/lessons/", import.meta.url);
const goldenFile = new URL("../content/golden.json", import.meta.url);
const callBudget = 2_000_000;
const watchdogMs = 30_000;

function virtualInputs(steps: GoldenSpec["keys"]) {
  const schedule = [...steps].sort((a, b) => a.at - b.at);
  const keys = new Int32Array(KEY_SLOTS);
  let time = 0;
  let next = 0;
  const clock = {
    now: () => time,
    sleep(ms: number): void {
      time += ms;
      let step = schedule[next];
      while (step && step.at <= time) {
        keys[KEYS[step.key]] = Number(step.down);
        step = schedule[++next];
      }
    },
  };
  clock.sleep(0);
  return { clock, keys };
}

interface GoldenFrame {
  hash: string;
  assertion?: string;
}

interface MemorySample {
  virtualMs: number;
  peakBytes: number;
}

type LessonResult = Result<GoldenFrame | MemorySample, string>;

async function runLesson({ lesson, framesDir, measureMemory }: GoldenJob): Promise<LessonResult> {
  const shims = {
    kandinsky: readFileSync(new URL("../src/runtime/shims/kandinsky.py", import.meta.url), "utf8"),
    ion: readFileSync(new URL("../src/runtime/shims/ion.py", import.meta.url), "utf8"),
    time: readFileSync(new URL("../src/runtime/shims/time.py", import.meta.url), "utf8"),
  };
  const common = {
    shims,
    seed: lesson.golden.seed,
    budget: { ms: lesson.golden.ms, calls: callBudget },
    output: () => {},
  };
  if (measureMemory) {
    const inputs = virtualInputs(lesson.golden.keys);
    let peakBytes = 0;
    const run = await runEngine({
      ...common, ...inputs, code: lesson.solution, pixels: new Uint8ClampedArray(FRAME_BYTES),
      budget: { ms: 600_000, calls: callBudget },
      onMemoryPeak: bytes => { peakBytes = bytes; },
    });
    if (!run.ok) return { ok: false, error: run.error.traceback };
    if (run.value.cut && inputs.clock.now() < 600_000) {
      return { ok: false, error: "solution reached the call limit before ten virtual minutes" };
    }
    return { ok: true, value: { peakBytes, virtualMs: inputs.clock.now() } };
  }
  const starter = await runEngine({
    ...common,
    ...virtualInputs(lesson.golden.keys),
    pixels: new Uint8ClampedArray(FRAME_BYTES),
    code: lesson.starter,
  });
  if (!starter.ok) {
    return { ok: false, error: `starter: ${starter.error.type}: ${starter.error.message}` };
  }

  const pixels = new Uint8ClampedArray(FRAME_BYTES);
  const solution = await runEngine({
    ...common,
    ...virtualInputs(lesson.golden.keys),
    pixels,
    code: lesson.solution,
    check: lesson.check,
  });
  if (!solution.ok) {
    return { ok: false, error: `solution: ${solution.error.type}: ${solution.error.message}` };
  }
  const error = solution.value.checkError;
  if (error && error.type !== "AssertionError") return { ok: false, error: error.traceback };
  const assertion = error && lesson.check?.split("\n")[(error.line ?? 0) - 1]?.trim();

  if (framesDir) {
    mkdirSync(framesDir, { recursive: true });
    writeFileSync(`${framesDir}/${lesson.id}.png`, encodePng(pixels, SCREEN_WIDTH, SCREEN_HEIGHT));
  }
  return { ok: true, value: {
    hash: createHash("sha256").update(pixels).digest("hex"),
    assertion: error && `check line ${error.line ?? "?"}: ${assertion ?? error.type} — ${error.message}`,
  } };
}

interface GoldenJob {
  lesson: Lesson;
  framesDir?: string;
  measureMemory: boolean;
}

function checkLesson(job: GoldenJob): Promise<LessonResult> {
  // A loop without shim calls cannot consume virtual time or the call budget.
  return new Promise((resolve) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: job });
    const timer = setTimeout(() => {
      void worker.terminate();
      resolve({ ok: false, error: "timed out without finishing or reaching the virtual budget" });
    }, watchdogMs);

    worker.once("message", (result: LessonResult) => {
      clearTimeout(timer);
      resolve(result);
    });
    worker.once("error", (error) => {
      clearTimeout(timer);
      resolve({ ok: false, error: error instanceof Error ? error.message : String(error) });
    });
    worker.once("exit", (code) => {
      clearTimeout(timer);
      resolve({ ok: false, error: `golden worker exited before sending a result (${code})` });
    });
  });
}

function loadLesson(file: string): Result<Lesson, string> {
  try {
    const lesson = parseLesson(file, readFileSync(new URL(file, lessonsDir), "utf8"));
    return lesson.ok ? lesson : { ok: false, error: lesson.error.message };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

function loadHashes(update: boolean): Result<Record<string, unknown>, string> {
  if (update) return { ok: true, value: {} };
  try {
    const hashes: unknown = JSON.parse(readFileSync(goldenFile, "utf8"));
    if (typeof hashes !== "object" || hashes === null || Array.isArray(hashes)) {
      return { ok: false, error: "content/golden.json must contain an object of lesson hashes" };
    }
    return { ok: true, value: hashes as Record<string, unknown> };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

async function main(): Promise<void> {
  const measureMemory = process.argv.includes("--memory");
  const update = process.argv.includes("--update") && !measureMemory;
  const framesFlag = process.argv.indexOf("--frames");
  const framesDir = framesFlag === -1 ? undefined : process.argv[framesFlag + 1];
  const expected = loadHashes(update || measureMemory);
  const hashes: Record<string, string> = {};
  let failed = false;

  function fail(id: string, reason: string): void {
    console.error(`FAIL ${id}: ${reason.replace(/\s*\r?\n\s*/g, " ")}`);
    failed = true;
  }

  const files = readdirSync(lessonsDir).filter((name) => name.endsWith(".md")).sort();
  for (const file of files) {
    const id = file.slice(0, -3);
    if (!expected.ok) {
      fail(id, expected.error);
      continue;
    }
    const lesson = loadLesson(file);
    const result = lesson.ok ? await checkLesson({ lesson: lesson.value, framesDir, measureMemory }) : lesson;
    if (!result.ok) {
      fail(id, result.error);
      continue;
    }
    if ("peakBytes" in result.value) {
      console.log(`${id}: ${result.value.peakBytes} bytes at ${result.value.virtualMs} virtual ms`);
      continue;
    }
    const { hash, assertion } = result.value;
    if (assertion) fail(id, assertion);
    const expectedHash = expected.value[id];
    if (!update && hash !== expectedHash) {
      fail(id, expectedHash === undefined ? "missing golden hash" : `framebuffer hash changed (got ${hash})`);
      continue;
    }
    hashes[id] = hash;
    if (!assertion) console.log(`ok ${id}`);
  }
  if (failed) process.exitCode = 1;
  if (update && Object.keys(hashes).length === files.length) writeFileSync(goldenFile, JSON.stringify(hashes, null, 2) + "\n");
}

if (parentPort) {
  const job = workerData as GoldenJob;
  parentPort.postMessage(await runLesson(job));
}
else await main();
