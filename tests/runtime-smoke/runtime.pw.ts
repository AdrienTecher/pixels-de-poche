import { expect, test } from "@playwright/test";
import { KEYS, SCREEN_WIDTH, type RunEvent } from "../../src/runtime/contract.ts";

test.beforeEach(async ({ page }) => {
  await page.goto("tests/runtime-smoke/fixture.html");
  await page.waitForFunction(() => window.runtimeSmoke !== undefined);
});

test("shares RGB565 frame writes and waits in the worker", async ({ page }) => {
  const result = await page.evaluate(async ({ width, key }) => {
    const { runtime, runToExit } = window.runtimeSmoke;
    const before = runtime.readFrame().generation;
    const draw = await runToExit("from kandinsky import *\nfill_rect(10,10,20,20,(255,0,0))");
    const { pixels, generation } = runtime.readFrame();
    const offset = (15 * width + 15) * 4;
    const rgba = Array.from(pixels.slice(offset, offset + 4));

    runtime.setKey(key, true);
    const sleep = await runToExit([
      "from ion import keydown, KEY_LEFT",
      "from time import sleep, monotonic",
      "assert keydown(KEY_LEFT)",
      "start = monotonic()",
      "sleep(.05)",
      "print('awake')",
    ].join("\n"), { check: "assert monotonic() - start >= .045" });
    runtime.releaseAllKeys();
    const keys = await runToExit("from ion import keydown, KEY_LEFT\nprint(keydown(KEY_LEFT))");
    const reset = Array.from(runtime.readFrame().pixels.slice(offset, offset + 4));
    return { before, draw, generation, rgba, sleep, keys, reset, isolated: crossOriginIsolated };
  }, { width: SCREEN_WIDTH, key: KEYS.KEY_LEFT });

  expect(result.isolated).toBe(true);
  expect(result.draw).toEqual([{ kind: "exit", reason: "done" }]);
  expect(result.generation).toBe(result.before + 2);
  expect(result.rgba).toEqual([248, 0, 0, 255]);
  expect(result.sleep).toEqual([
    { kind: "output", text: "awake\n" },
    { kind: "check", passed: true, message: "" },
    { kind: "exit", reason: "done" },
  ]);
  expect(result.keys).toEqual([{ kind: "output", text: "False\n" }, { kind: "exit", reason: "done" }]);
  expect(result.reset).toEqual([248, 252, 248, 255]);
});

test("stops a tight loop once and reports a later NameError at the pupil's line", async ({ page }) => {
  const stopped = await page.evaluate(async () => {
    const { runtime, runToExit } = window.runtimeSmoke;
    await runToExit("pass");
    const events: RunEvent[] = [];
    const unsubscribe = runtime.on((event) => events.push(event));
    const start = performance.now();
    runtime.run("while True:\n  pass");
    await new Promise((resolve) => setTimeout(resolve, 150));
    const wasRunning = runtime.running;
    runtime.stop();
    runtime.stop();
    const elapsed = performance.now() - start;
    await new Promise((resolve) => setTimeout(resolve, 50));
    unsubscribe();
    return { events, elapsed, wasRunning, running: runtime.running };
  });

  expect(stopped.elapsed).toBeLessThan(500);
  expect(stopped.wasRunning).toBe(true);
  expect(stopped.running).toBe(false);
  expect(stopped.events).toEqual([{ kind: "exit", reason: "stopped" }]);

  const error = await page.evaluate(() => window.runtimeSmoke.runToExit(
    "print('before error')\ndef fail():\n    missing_name()\nfail()",
    { check: "print('check should not run')" },
  ));
  expect(error).toEqual([
    { kind: "output", text: "before error\n" },
    { kind: "error", error: expect.objectContaining({ type: "NameError", line: 3 }) },
    { kind: "exit", reason: "error" },
  ]);
});

test("replaces a worker that has entered an infinite loop", async ({ page }) => {
  const events = await page.evaluate(() => new Promise<RunEvent[]>((resolve) => {
    const { runtime } = window.runtimeSmoke;
    const events: RunEvent[] = [];
    const unsubscribe = runtime.on((event) => {
      events.push(event);
      if (event.kind === "output" && event.text === "loop ready\n") runtime.run("print('new run')");
      if (event.kind === "exit" && event.reason === "done") {
        unsubscribe();
        resolve(events);
      }
    });
    runtime.run("print('loop ready')\nwhile True:\n    pass");
  }));

  expect(events).toEqual([
    { kind: "output", text: "loop ready\n" },
    { kind: "exit", reason: "stopped" },
    { kind: "output", text: "new run\n" },
    { kind: "exit", reason: "done" },
  ]);
});
