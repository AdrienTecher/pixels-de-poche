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
  expect(result.rgba).toEqual([255, 0, 0, 255]);
  expect(result.sleep).toEqual([
    { kind: "output", text: "awake\n" },
    { kind: "check", passed: true, message: "" },
    { kind: "exit", reason: "done" },
  ]);
  expect(result.keys).toEqual([{ kind: "output", text: "False\n" }, { kind: "exit", reason: "done" }]);
  expect(result.reset).toEqual([255, 255, 255, 255]);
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

test("delivers partial output during sleep and during a Python-only loop", async ({ page }) => {
  for (const tail of ["from time import sleep\nsleep(600)", "while True: pass"]) {
    await page.evaluate((tail) => {
      const { runtime } = window.runtimeSmoke;
      document.body.textContent = "";
      const off = runtime.on((event) => {
        if (event.kind === "output") document.body.append(event.text);
        if (event.kind === "exit") off();
      });
      runtime.run("print('prêt')\nprint('score : é', end='')\n" + tail);
    }, tail);
    await expect(page.locator("body")).toHaveText("prêt\nscore : é", { timeout: 2000, useInnerText: false });
    await page.evaluate(() => window.runtimeSmoke.runtime.stop());
  }
});

test("BACK interrupts a tight loop or sleeping code at its line exactly once", async ({ page }) => {
  for (const tail of ["while True: pass", "sleep(3600)", "while not keydown(KEY_BACK): pass"]) {
    const events = await page.evaluate(({ tail, back }) => {
      const { runtime } = window.runtimeSmoke;
      return new Promise<RunEvent[]>((resolve) => {
        const events: RunEvent[] = [];
        const off = runtime.on((event) => {
          events.push(event);
          if (event.kind === "output") setTimeout(() => {
            runtime.setKey(back, true);
            runtime.setKey(back, false);
          }, 30);
          if (event.kind === "exit") { off(); resolve(events); }
        });
        runtime.run("from time import sleep\nfrom ion import *\nprint('ready')\n" + tail);
      });
    }, { tail, back: KEYS.KEY_BACK });
    expect(events).toEqual([
      { kind: "output", text: "ready\n" },
      { kind: "error", error: expect.objectContaining({ type: "KeyboardInterrupt", line: 4 }) },
      { kind: "exit", reason: "error" },
    ]);
  }
});

test("keeps the console and Stop button responsive during a print flood", async ({ page }) => {
  await page.evaluate(() => {
    const { runtime, panel } = window.runtimeSmoke;
    const stop = document.createElement("button");
    stop.textContent = "Arrêter";
    stop.onclick = () => runtime.stop();
    document.body.append(panel.node, stop);
    runtime.on((event) => { if (event.kind === "output") panel.append(event.text); });
    runtime.run("n = 0\nwhile True:\n print(n)\n n += 1");
  });
  const log = page.locator(".console-log pre");
  await expect.poll(() => log.textContent({ timeout: 2000 }).then((s) => Number(s?.trim().split("\n").at(-1)))).toBeGreaterThan(800);
  await page.getByRole("button", { name: "Arrêter" }).click({ timeout: 1500 });
  await page.evaluate(() => new Promise(requestAnimationFrame));
  expect(await page.evaluate(() => window.runtimeSmoke.runtime.running)).toBe(false);
  const text = (await log.textContent())!;
  const lines = text.trimEnd().split("\n");
  expect(lines.length).toBe(400);
  // Stop may land between two bytes of the final number.
  const complete = text.endsWith("\n") ? lines : lines.slice(0, -1);
  const first = Number(complete[0]);
  expect(complete.every((line, i) => line === String(first + i))).toBe(true);
  if (!text.endsWith("\n")) expect(String(first + complete.length).startsWith(lines.at(-1)!)).toBe(true);
});

for (const asset of ["worker", "wasm"]) {
  test(`reports a LoadError when the ${asset} cannot load`, async ({ page, context }) => {
    await context.route(asset === "wasm" ? "**/*.wasm" : "**/worker-*.js", (route) => route.abort());
    const events = await page.evaluate(() => window.runtimeSmoke.runToExit("pass"));
    expect(events).toEqual([
      { kind: "error", error: expect.objectContaining({ type: "LoadError", line: null }) },
      { kind: "exit", reason: "error" },
    ]);
  });
}

test("publishes an unterminated UTF-8 line within 100 ms of a warm run", async ({ page }) => {
  const elapsed = await page.evaluate((ok) => new Promise<number>((resolve) => {
    const { runtime } = window.runtimeSmoke;
    let start = 0;
    const off = runtime.on((event) => {
      if (event.kind !== "output") return;
      if (event.text === "ready\n") {
        start = performance.now();
        runtime.setKey(ok, true);
      } else if (event.text === "é") {
        off();
        runtime.stop();
        runtime.releaseAllKeys();
        resolve(performance.now() - start);
      }
    });
    runtime.run("from ion import *\nprint('ready')\nwhile not keydown(KEY_OK): pass\nprint('é', end='')\nwhile True: pass");
  }), KEYS.KEY_OK);
  expect(elapsed).toBeLessThan(100);
});

test("drains published output before reporting Stop or an error", async ({ page }) => {
  const events = await page.evaluate(async () => {
    const { runtime, runToExit } = window.runtimeSmoke;
    const error = await runToExit("print('erreur é', end='')\nraise ValueError('x')");
    const stopped: RunEvent[] = [];
    const off = runtime.on((event) => stopped.push(event));
    runtime.run("from kandinsky import set_pixel\nprint('fin é', end='')\nset_pixel(0,0,'r')\nwhile True: pass");
    const initial = runtime.readFrame().generation;
    while (runtime.readFrame().generation === initial) {
      await new Promise((resolve) => setTimeout(resolve, 1));
    }
    runtime.stop();
    off();
    return { error, stopped };
  });
  expect(events.error).toEqual([
    { kind: "output", text: "erreur é" },
    { kind: "error", error: expect.objectContaining({ type: "ValueError", line: 2 }) },
    { kind: "exit", reason: "error" },
  ]);
  expect(events.stopped).toEqual([{ kind: "output", text: "fin é" }, { kind: "exit", reason: "stopped" }]);
});

test("classifies a downloaded invalid wasm binary as a load failure", async ({ page, context }) => {
  await context.route("**/*.wasm", route => route.fulfill({
    contentType: "application/wasm", body: "invalid wasm",
  }));
  const events = await page.evaluate(() => window.runtimeSmoke.runToExit("pass"));
  expect(events).toEqual([
    { kind: "error", error: expect.objectContaining({ type: "LoadError", line: null }) },
    { kind: "exit", reason: "error" },
  ]);
});

test("ends an allocating worker with MemoryError and permits a fresh run", async ({ page }) => {
  const events = await page.evaluate(() => window.runtimeSmoke.runToExit("for i in range(50000): x = [0] * 320"));
  expect(events).toEqual([
    { kind: "error", error: expect.objectContaining({ type: "MemoryError", message: "Program memory limit reached" }) },
    { kind: "exit", reason: "error" },
  ]);
  expect(await page.evaluate(() => window.runtimeSmoke.runToExit("pass"))).toEqual([{ kind: "exit", reason: "done" }]);
});
