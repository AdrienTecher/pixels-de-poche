import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { strings } from "../../src/ui/strings.ts";

const lessonPath = "./#/lecon/00-bienvenue";
const sandboxPath = "./#/bac-a-sable";
const codeKey = "pdp:code:00-bienvenue";
const lessonTitle = "Ton premier pixel";
const starter = "from kandinsky import *\n\nset_pixel(160, 111, color(255, 0, 0))\n";
const edited = "print('Salut !')\nprint(12)\n";

const editor = (page: Page) => page.getByRole("textbox", { name: strings.editor });
const screen = (page: Page) => page.locator("canvas.screen");
const screenLegend = (page: Page) => page.locator("#screen-keys");

async function enterCode(page: Page, code: string) {
  await editor(page).click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(code);
}

async function pixel(page: Page, x: number, y: number) {
  return screen(page).evaluate((canvas: HTMLCanvasElement, [px, py]) => {
    const rgba = canvas.getContext("2d")?.getImageData(px, py, 1, 1).data;
    return rgba && Array.from(rgba);
  }, [x, y] as const);
}

test("Course map opens lesson 1 and records progress on return", async ({ page }) => {
  await page.goto("./");
  await expect(page.getByRole("heading", { name: strings.course, exact: true })).toBeVisible();
  for (const part of strings.courseParts) await expect(page.getByRole("heading", { name: part })).toBeVisible();
  const card = page.getByRole("link", { name: new RegExp(lessonTitle) });
  await expect(card).toContainText(strings.progress.new);
  await card.click();
  await expect(page).toHaveURL(/#\/lecon\/00-bienvenue$/);
  await expect(page.getByRole("heading", { name: lessonTitle, exact: true })).toBeVisible();
  await page.getByRole("link", { name: strings.backToCourse }).click();
  await expect(card).toContainText(strings.progress["en-cours"]);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("pdp:progress") ?? "{}")))
    .toMatchObject({ "00-bienvenue": "en-cours" });
});

test("Starter edits autosave, reload, and reset after confirmation", async ({ page }) => {
  await page.goto(lessonPath);
  await expect(editor(page)).toContainText("set_pixel(160, 111, color(255, 0, 0))");
  await enterCode(page, edited);
  expect(await page.evaluate((key) => localStorage.getItem(key), codeKey)).toBe(edited);
  await page.reload();
  await expect(editor(page)).toContainText("print('Salut !')");
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("button", { name: strings.reset }).click();
  await expect(editor(page)).toContainText("print('Salut !')");
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: strings.reset }).click();
  expect(await page.evaluate((key) => localStorage.getItem(key), codeKey)).toBe(starter);
});

test("Download contains the edited Python and uses the calculator filename", async ({ page }) => {
  await page.goto(lessonPath);
  await enterCode(page, edited);
  const started = page.waitForEvent("download");
  await page.getByRole("button", { name: strings.download }).click();
  const download = await started;
  expect(download.suggestedFilename()).toBe("pdp_00_bienvenue.py");
  expect(await readFile(await download.path(), "utf8")).toBe(edited);
});

test("Copy writes the editor contents to the clipboard", async ({ context, page }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(lessonPath);
  await enterCode(page, edited);
  await page.getByRole("button", { name: strings.copy, exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: strings.copied })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(edited);
});

test("Examples require confirmation and preserve the original across reloads", async ({ page }) => {
  await page.goto(lessonPath);
  await enterCode(page, edited);
  const example = page.getByRole("button", { name: strings.tryCode, exact: true }).last();
  page.once("dialog", async (dialog) => {
    expect(dialog.message()).toBe(strings.confirmSnippet);
    await dialog.dismiss();
  });
  await example.click();
  await expect(editor(page)).toContainText("print('Salut !')");
  page.once("dialog", (dialog) => dialog.accept());
  await example.click();
  await expect(editor(page)).toContainText("for x in range(100, 200):");
  await expect(editor(page)).toBeFocused();
  await enterCode(page, "print('Essai')");
  expect(await page.evaluate((key) => localStorage.getItem(key), codeKey)).toBe(edited);
  await page.reload();
  await expect(editor(page)).toContainText("print('Essai')");
  const back = page.getByRole("button", { name: strings.backToDraft });
  page.once("dialog", (dialog) => dialog.dismiss());
  await back.click();
  await expect(editor(page)).toContainText("print('Essai')");
  page.once("dialog", (dialog) => dialog.accept());
  await back.click();
  await expect(editor(page)).toContainText("print('Salut !')");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(editor(page)).toContainText("print('Salut !')");
  await expect(back).toBeHidden();
});

test("A pupil explicitly chooses to keep a solution as their new draft", async ({ page }) => {
  await openRuntimePage(page, lessonPath);
  await enterCode(page, edited);
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: strings.showSolution }).click();
  await expect(editor(page)).toContainText("range(100, 220)");
  expect(await page.evaluate((key) => localStorage.getItem(key), codeKey)).toBe(edited);
  const keep = page.getByRole("button", { name: strings.keepTrial });
  page.once("dialog", (dialog) => dialog.dismiss());
  await keep.click();
  await expect(keep).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await keep.click();
  await page.reload();
  await expect(editor(page)).toContainText("range(100, 220)");
  await expect(keep).toBeHidden();
});

test("Loupe samples the top-left pixel of the idle screen", async ({ page }) => {
  await openRuntimePage(page, lessonPath);
  await screen(page).hover({ position: { x: 0.5, y: 0.5 } });
  const loupe = page.locator(".loupe");
  await expect(loupe).toBeVisible();
  await expect(loupe).toContainText("x 0 · y 0");
  const rgba = await pixel(page, 0, 0);
  expect(rgba).toHaveLength(4);
  await expect(loupe).toContainText(`(${rgba?.slice(0, 3).join(", ")})`);
  await expect(page.locator(".screen-readout")).toContainText("x 0 · y 0");
});

test("Touch holds open the loupe and releasing closes it", async ({ page, context, isMobile }) => {
  await openRuntimePage(page, lessonPath);
  if (isMobile) await page.getByRole("button", { name: strings.output, exact: true }).tap();
  await expect(screen(page)).toBeInViewport({ ratio: 1 });
  const bounds = await screen(page).boundingBox();
  if (!bounds) throw new Error("Missing calculator screen");
  const session = await context.newCDPSession(page);
  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart", touchPoints: [{ x: bounds.x + 45, y: bounds.y + 45 }],
  });
  await expect(page.locator(".loupe")).toBeVisible();
  await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect(page.locator(".loupe")).toBeHidden();
});

test("An on-screen key stays pressed until the pointer leaves or releases", async ({ page }) => {
  await page.goto(lessonPath);
  const right = page.getByRole("button", { name: strings.right, exact: true });
  await screen(page).focus();
  await right.hover({ position: { x: 8, y: 1 } });
  await page.mouse.down();
  await expect(right).toHaveClass(/held/);
  await page.mouse.move(0, 0);
  await expect(right).not.toHaveClass(/held/);
  await page.mouse.up();
  await right.hover();
  await page.mouse.down();
  await expect(right).toHaveClass(/held/);
  await page.mouse.up();
  await expect(right).not.toHaveClass(/held/);
});

test("Keyboard traversal reaches every visible control", async ({ page }) => {
  await openRuntimePage(page, lessonPath);
  const controls = page.locator(':is(a[href], button, summary, canvas[tabindex="0"], [contenteditable="true"]):visible');
  const count = await controls.count();
  expect(count).toBeGreaterThan(15);
  await controls.evaluateAll((elements) => {
    for (const [index, control] of elements.entries()) control.setAttribute("data-tab-index", String(index));
  });
  const reached = new Set<string>();
  for (let index = 0; index < count + 8; index += 1) {
    if (await editor(page).evaluate((node) => node === document.activeElement)) {
      await page.keyboard.press("Escape");
    }
    await page.keyboard.press("Tab");
    const focused = await page.evaluate(() => document.activeElement?.getAttribute("data-tab-index"));
    if (focused != null) {
      expect(await page.evaluate(() => document.activeElement?.matches(":focus-visible"))).toBe(true);
      reached.add(focused);
    }
    if (reached.size === count) break;
  }
  expect(reached.size).toBe(count);
});

test("Tab indents and Escape then Tab leaves the editor safely @ui-fix", async ({ page }) => {
  await openRuntimePage(page, lessonPath);
  let confirmations = 0;
  page.on("dialog", async (dialog) => {
    confirmations += 1;
    await dialog.dismiss();
  });
  await enterCode(page, "if True:\n    pass");
  await page.keyboard.press("Tab");
  await expect(editor(page)).toBeFocused();
  const saved = () => page.evaluate((key) => localStorage.getItem(key), codeKey);
  expect(await saved()).toBe("if True:\n        pass");
  await page.keyboard.press("Shift+Tab");
  expect(await saved()).toBe("if True:\n    pass");
  await expect(editor(page)).toHaveAccessibleDescription(/Échap.*Tab/);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: strings.download })).toBeFocused();
  expect(confirmations).toBe(0);
});

test("touch keys indent Python and keep undo within the open trial", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "Uses a touch viewport.");
  await page.setViewportSize({ width: 320, height: 640 });
  await openRuntimePage(page, lessonPath);
  const tools = page.getByRole("group", { name: strings.editTools });
  const undo = tools.getByRole("button", { name: strings.undoEdit });
  const redo = tools.getByRole("button", { name: strings.redoEdit });
  const code = "if True:\nprint(7)";
  const indented = "if True:\n    print(7)";
  const saved = () => page.evaluate((key) => localStorage.getItem(key), codeKey);
  await expect(undo).toBeDisabled();
  await enterCode(page, code);
  await tools.getByText(strings.indent, { exact: true }).tap();
  await expect(editor(page)).toBeFocused();
  expect(await saved()).toBe(indented);
  await undo.tap();
  expect(await saved()).toBe(code);
  await redo.tap();
  expect(await saved()).toBe(indented);
  await tools.getByText(strings.outdent, { exact: true }).tap();
  expect(await saved()).toBe(code);
  await undo.tap();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: strings.showSolution }).tap();
  await expect(undo).toBeDisabled();
  await expect(redo).toBeDisabled();
  await page.getByRole("button", { name: strings.backToDraft }).tap();
  await expect(undo).toBeDisabled();
  expect(await saved()).toBe(indented);
  await page.getByRole("button", { name: strings.run, exact: true }).tap();
  await expect(page.getByRole("log")).toHaveText("7");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test("The run shortcut keeps subsequent typing in the editor @ui-fix", async ({ page }) => {
  await openRuntimePage(page, sandboxPath);
  await enterCode(page, "print('Salut !')\n");
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(editor(page)).toBeFocused();
  await page.keyboard.type("# Suite");
  await expect(editor(page)).toContainText("# Suite");
  await expect(page.getByRole("log")).toContainText("Salut !");
});

test("Course cards and lesson headings start at 1 and end at 14 @ui-fix", async ({ page }) => {
  await page.goto("./");
  await expect(page.locator(".card-number")).toHaveText(Array.from({ length: 14 }, (_, index) => String(index + 1)));
  await expect(page.locator(".course-range")).toHaveText(["1–4", "5–11", "12–14"]);
  await page.locator(".lesson-card").first().click();
  await expect(page).toHaveURL(/#\/lecon\/00-bienvenue$/);
  await expect(page.locator(".lesson-position")).toHaveText("Leçon 1 sur 14");
  await page.getByRole("link", { name: strings.backToCourse }).click();
  await page.locator(".lesson-card").last().click();
  await expect(page).toHaveURL(/#\/lecon\/13-rebonds$/);
  await expect(page.locator(".lesson-position")).toHaveText("Leçon 14 sur 14");
});

for (const width of [320, 360, 390]) {
  test(`Vérifier keeps the verdict and the défi card in view at ${width}px @ui-fix`, async ({ page }, info) => {
    test.skip(info.project.name !== "phone", "Uses a touch viewport.");
    await page.setViewportSize({ width, height: 740 });
    await openRuntimePage(page, lessonPath);
    const verify = page.getByRole("button", { name: strings.verify, exact: true });
    await verify.evaluate((node) => node.scrollIntoView({ block: "end" }));
    await verify.tap();
    const verdict = page.locator(".check-result");
    await expect(verdict).toContainText("Utilise le bleu demandé");
    await expect(verdict).toBeInViewport({ ratio: 1 });
    await expect(verify).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("button", { name: strings.inspectPixel(100, 50) })).toBeInViewport({ ratio: 1 });
    await expect(page.locator(".panel-nav [aria-current]")).toHaveText(strings.challenge);
    await expect(screen(page)).not.toBeFocused();
  });
}

test("Phone pad targets are at least 44px and BACK is secondary @ui-fix", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "Uses a touch viewport.");
  for (const width of [320, 360, 390]) {
    await page.setViewportSize({ width, height: 740 });
    await openRuntimePage(page, sandboxPath);
    const pad = page.getByRole("group", { name: strings.pad });
    await expect(pad.getByRole("button")).toHaveCount(7);
    for (const key of await pad.getByRole("button").all()) {
      const bounds = await key.boundingBox();
      expect(bounds?.width).toBeGreaterThanOrEqual(44);
      expect(bounds?.height).toBeGreaterThanOrEqual(44);
    }
    const back = pad.getByRole("button", { name: /Arrêter.*BACK/i });
    await expect(back).toBeVisible();
    await expect(screenLegend(page)).toContainText(/Échap.*arrête.*BACK/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
});

test("Screen keys reach the program and pressing the pad restores screen focus @ui-fix", async ({ page, isMobile }) => {
  await openRuntimePage(page, sandboxPath);
  await enterCode(page, [
    "from ion import *",
    "from time import sleep",
    "print('Prêt')",
    "avant = None",
    "while True:",
    "    touches = (keydown(KEY_EXE), keydown(KEY_OK), keydown(KEY_RIGHT), keydown(KEY_BACKSPACE))",
    "    if touches != avant:",
    "        print(''.join('1' if touche else '0' for touche in touches))",
    "        avant = touches",
    "    sleep(0.02)",
  ].join("\n"));
  await page.getByRole("button", { name: strings.run, exact: true }).click();
  const log = page.getByRole("log");
  await expect(log).toContainText("Prêt");
  for (const [key, state] of [["Enter", "1100"], ["Space", "0100"], ["Backspace", "0001"]] as const) {
    await page.keyboard.down(key);
    try {
      await expect(log).toContainText(state);
    } finally {
      await page.keyboard.up(key);
    }
  }
  await expect(screenLegend(page)).toContainText(/Entrée.*EXE.*OK/);
  const legend = await screenLegend(page).boundingBox();
  expect(legend?.width).toBeGreaterThan(100);
  expect(legend?.height).toBeGreaterThan(10);
  const ok = page.getByRole("button", { name: strings.ok, exact: true });
  if (isMobile) await ok.tap();
  else await ok.click();
  await expect(screen(page)).toBeFocused();
  await page.keyboard.down("ArrowRight");
  try {
    await expect(log).toContainText("0010");
  } finally {
    await page.keyboard.up("ArrowRight");
  }
});

test("Escape stops the running program through the calculator BACK key @runtime-v2", async ({ page }) => {
  await openRuntimePage(page, sandboxPath);
  await enterCode(page, "from time import sleep\nwhile True: sleep(0.05)");
  await page.getByRole("button", { name: strings.run, exact: true }).click();
  const stop = page.getByRole("button", { name: strings.stop, exact: true });
  await expect(stop).toBeEnabled();
  await page.keyboard.press("Escape");
  await expect(stop).toBeDisabled();
});

test("Canvas fits at two integer pixels per device pixel and the loupe still uses device coordinates @ui-fix", async ({ page }) => {
  await page.setViewportSize({ width: 860, height: 900 });
  await openRuntimePage(page, sandboxPath);
  await expect(screen(page)).toHaveCSS("width", "640px");
  await expect(screen(page)).toHaveCSS("height", "444px");
  await expect(screen(page)).toHaveCSS("image-rendering", "pixelated");
  await screen(page).hover({ position: { x: 321, y: 223 } });
  await expect(page.locator(".screen-readout")).toContainText("x 160 · y 111");
  await page.setViewportSize({ width: 320, height: 740 });
  await expect.poll(async () => (await screen(page).boundingBox())?.width).toBeLessThan(320);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test("After a hard refresh, an active but non-controlling worker still gets its one reload", async ({ page }) => {
  // Shift+Reload: the worker is already active, the page is uncontrolled, and no controllerchange comes.
  await page.addInitScript(() => {
    const serviceWorkers = navigator.serviceWorker;
    Object.defineProperty(serviceWorkers, "controller", { get: () => null });
    Object.defineProperty(serviceWorkers, "ready", { value: Promise.resolve({ active: {} }) });
    Object.defineProperty(serviceWorkers, "register", {
      value: async () => Object.assign(new EventTarget(), { scope: location.origin, active: {} }),
    });
  });
  await page.goto(sandboxPath);
  // The reload may interrupt the first load before its load event; the session flag records it.
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem("pdp:isolation-reloaded"))).toBe("1");
  await expect(page.locator(".screen-notice")).toContainText(/navigation privée/i);
});

test.describe("without cross-origin isolation", () => {
  // Blocking the service worker keeps COOP/COEP off, as on a first visit before it takes over.
  test.use({ serviceWorkers: "block" });

  test("Sandbox works independently and explains the missing runtime @ui-fix", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("./");
    await page.getByRole("link", { name: strings.sandbox }).click();
    await expect(page.getByRole("heading", { name: strings.sandbox })).toBeVisible();
    await expect(page.getByText(strings.unavailable.preparing[0], { exact: true })).toBeVisible();
    await enterCode(page, edited);
    await page.keyboard.press("ControlOrMeta+Enter");
    await expect(editor(page)).toBeFocused();
    await expect(page.getByRole("log")).toContainText(/ne peut pas démarrer/);
    await page.getByRole("button", { name: strings.run, exact: true }).click();
    await expect(page.getByRole("log")).toContainText(/ne peut pas démarrer/);
    await page.reload();
    await expect(editor(page)).toContainText("print('Salut !')");
    // Playwright's blocked register() resolves to undefined, which no browser does; coi-serviceworker trips on it.
    expect(errors.filter((message) => !message.includes("reading 'scope'"))).toEqual([]);
  });

  test("After one automatic isolation reload the notice offers a working manual reload @ui-fix", async ({ page }) => {
    await page.addInitScript(() => {
      const serviceWorkers = navigator.serviceWorker;
      let controller = null as object | null;
      Object.defineProperty(serviceWorkers, "controller", { get: () => controller });
      Object.defineProperty(serviceWorkers, "ready", {
        value: new Promise((resolve) => window.addEventListener("load", () => resolve({ active: {} }), { once: true })),
      });
      Object.defineProperty(serviceWorkers, "register", {
        value: async () => {
          const registration = Object.assign(new EventTarget(), { scope: location.origin, active: null });
          window.addEventListener("load", () => {
            registration.dispatchEvent(new Event("updatefound"));
            controller = {};
            serviceWorkers.dispatchEvent(new Event("controllerchange"));
          }, { once: true });
          return registration;
        },
      });
    });
    let loads = 0;
    page.on("load", () => { loads += 1; });
    await page.goto(sandboxPath);
    const notice = page.locator(".screen-notice");
    await expect(notice).toContainText(/navigation privée/i);
    await expect(notice).toContainText(/navigateur très ancien/);
    await expect(notice).toContainText(/dans un autre site/);
    await expect.poll(() => loads).toBe(2);
    const reloaded = page.waitForEvent("load");
    await notice.getByRole("button", { name: strings.reloadPage }).click();
    await reloaded;
    await expect(notice).toContainText(/navigation privée/i);
    expect(loads).toBe(3);
  });

  test("Visual baseline — home", async ({ page }) => {
    await page.goto("./");
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator(".game-cover")).toHaveJSProperty("naturalWidth", 256);
    await expect(page).toHaveScreenshot("home.png", { animations: "disabled" });
  });

  test("Visual baseline — isolation notice", async ({ page, isMobile }) => {
    await page.addInitScript(() => sessionStorage.setItem("pdp:isolation-reloaded", "1"));
    await page.goto(sandboxPath);
    await expect(page.locator(".screen-notice")).toContainText(/navigation privée/i);
    if (isMobile) await page.getByRole("button", { name: strings.output, exact: true }).tap();
    await expect(page.locator(".screen-notice")).toBeInViewport({ ratio: 1 });
    await page.evaluate(() => document.fonts.ready);
    await expect(page).toHaveScreenshot("isolation-notice.png", { animations: "disabled" });
  });

  test("A missing worker asset tells the pupil to reload @runtime-v2", async ({ page }) => {
    // Serve isolation headers directly so Playwright can intercept the worker request.
    await page.route((url) => url.pathname === "/pixels-de-poche/", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        headers: {
          ...response.headers(),
          "Cross-Origin-Opener-Policy": "same-origin",
          "Cross-Origin-Embedder-Policy": "require-corp",
        },
      });
    });
    await page.route(/\/assets\/worker-[^/]+\.js$/, (route) => route.fulfill({ status: 404 }));
    await openRuntimePage(page, sandboxPath);
    await page.getByRole("button", { name: strings.run, exact: true }).click();
    await expect(page.getByRole("log")).toContainText(strings.reloadForUpdate);
    await expect(page.getByRole("button", { name: strings.stop, exact: true })).toBeDisabled();
  });
});

test("Device route shows how to move a script to the calculator", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("link", { name: strings.devicePage }).click();
  await expect(page).toHaveURL(/#\/sur-ta-calculatrice$/);
  await expect(page.getByRole("heading", { name: "Avant d’envoyer" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /title:/ })).toHaveCount(0);
});

async function openRuntimePage(page: Page, path: string) {
  await page.goto(path);
  // First visit: the service worker installs, then reloads the page once with COOP/COEP.
  await page.waitForFunction(() => crossOriginIsolated, undefined, { timeout: 20_000 });
  await expect(page.locator(".screen-notice")).toHaveCount(0, { timeout: 20_000 });
  await expect(screen(page)).toBeVisible();
}

for (const [name, path] of [["lesson-00", lessonPath], ["sandbox", "./#/bac-a-sable"]] as const) {
  test(`Visual baseline — ${name}`, async ({ page }) => {
    await openRuntimePage(page, path);
    await page.evaluate(() => document.fonts.ready);
    await expect(page).toHaveScreenshot(`${name}.png`, { animations: "disabled" });
  });
}

test("Exécuter draws lesson 1’s red pixel @runtime", async ({ page }) => {
  await openRuntimePage(page, lessonPath);
  await page.getByRole("button", { name: strings.run, exact: true }).click();
  await expect.poll(async () => {
    const [red, green, blue, alpha] = await pixel(page, 160, 111) ?? [];
    return (red ?? 0) > 240 && green === 0 && blue === 0 && alpha === 255;
  }).toBe(true);
});

test("Vérifier reports failure, then accepts the solution and saves success @runtime", async ({ page }) => {
  await openRuntimePage(page, lessonPath);
  const verify = page.getByRole("button", { name: strings.verify, exact: true });
  await verify.click();
  await expect(page.getByRole("status").filter({ hasText: "Utilise le bleu demandé" })).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: strings.showSolution }).click();
  await verify.click();
  await expect(page.getByRole("status").filter({ hasText: strings.success })).toBeVisible();
  await page.getByRole("link", { name: strings.backToCourse }).click();
  await expect(page.getByRole("link", { name: new RegExp(lessonTitle) })).toContainText(strings.progress.reussie);
});

test("the first missing pixel opens in the pupil's own drawing until the next run or edit", async ({ page }) => {
  await openRuntimePage(page, lessonPath);
  const short = "from kandinsky import *\nfor x in range(100, 219):\n    set_pixel(x, 50, color(0, 0, 255))";
  await enterCode(page, short);
  const verify = page.getByRole("button", { name: strings.verify, exact: true });
  const inspect = page.getByRole("button", { name: strings.inspectPixel(219, 50) });
  await verify.click();
  await expect(page.locator(".check-result")).toContainText("dernier pixel bleu");
  await inspect.click();
  await expect(screen(page)).toBeFocused();
  const loupe = page.locator(".loupe");
  await expect(loupe).toBeInViewport({ ratio: 1 });
  await expect(loupe).toContainText(strings.coordinates(219, 50));
  await expect(loupe).toContainText("(255, 255, 255)");
  await page.keyboard.press("ArrowLeft");
  await expect(loupe).toContainText(strings.coordinates(218, 50));
  await expect(loupe).toContainText("(0, 0, 255)");
  await page.getByRole("button", { name: strings.showModel }).click();
  await expect(inspect).toHaveCount(0);
  await expect.poll(() => pixel(page, 219, 50)).toEqual([0, 0, 255, 255]);
  expect(await page.evaluate((key) => localStorage.getItem(key), codeKey)).toBe(short);
  await verify.click();
  await expect(inspect).toBeVisible();
  await enterCode(page, short.replace("219", "220"));
  await expect(inspect).toHaveCount(0);
  await verify.click();
  await expect(page.locator(".check-result")).toHaveText(strings.success);
});

test("Vérifier shows Python errors on the défi card @ui-fix", async ({ page }) => {
  await openRuntimePage(page, lessonPath);
  await enterCode(page, "print(inconnu)");
  await page.getByRole("button", { name: strings.verify, exact: true }).click();
  const verdict = page.locator(".check-result");
  await expect(verdict).toContainText("Python ne connaît pas « inconnu »");
  await expect(verdict).toBeInViewport({ ratio: 1 });
});

test("Arrêter interrupts an infinite loop and leaves the editor responsive @runtime", async ({ page }) => {
  await openRuntimePage(page, lessonPath);
  await enterCode(page, "while True: pass");
  await page.getByRole("button", { name: strings.run, exact: true }).click();
  const stop = page.getByRole("button", { name: strings.stop, exact: true });
  await expect(stop).toBeEnabled();
  await stop.click();
  await expect(stop).toBeDisabled();
  await enterCode(page, "print('Encore !')");
  await page.getByRole("button", { name: strings.run, exact: true }).click();
  await expect(page.getByRole("log")).toContainText("Encore !");
});

test("NameError displays a hint and highlights the faulty line @runtime", async ({ page }) => {
  await openRuntimePage(page, lessonPath);
  await enterCode(page, "score = 1\nprint(inconnu)");
  await page.getByRole("button", { name: strings.run, exact: true }).click();
  await expect(page.getByRole("log")).toContainText("À la ligne 2, Python ne connaît pas « inconnu ».");
  await expect(page.locator(".cm-error-line")).toHaveText("print(inconnu)");
  await expect(page.getByText(strings.traceback)).toBeVisible();
});

for (const [name, code, hint] of [
  ["OverflowError", "raise OverflowError('small int overflow')", /nombre.*sleep/],
  ["MemoryError", "raise MemoryError()", /mémoire.*sleep.*listes plus petites/],
  ["ImportError", "raise ImportError('no module named sys')", /kandinsky, ion, time, random et math/],
  ["f-string SyntaxError", "raise SyntaxError('invalid f-string')", /Ta NumWorks ne connaît pas les f-strings/],
  ["walrus SyntaxError", "raise SyntaxError('unsupported :=')", /Ta NumWorks ne connaît pas.*:=/],
  ["missing indentation", "if True:\nprint(1)", /Indente chaque bloc de quatre espaces/],
  ["LoadError", "class LoadError(Exception): pass\nraise LoadError('wasm')", /Recharge la page.*nouvelle version/],
] as const) {
  test(`The console gives a targeted hint for ${name} @ui-fix`, async ({ page }) => {
    await openRuntimePage(page, sandboxPath);
    await enterCode(page, code);
    await page.getByRole("button", { name: strings.run, exact: true }).click();
    const displayedHint = page.getByRole("log").locator(".error-hint");
    await expect(displayedHint).toHaveText(hint);
    if (name === "LoadError") {
      await expect(displayedHint).not.toContainText("Dans ton code");
      await expect(page.locator(".cm-error-line")).toHaveCount(0);
    }
    if (name === "missing indentation") await expect(page.locator(".cm-error-line")).toHaveText("print(1)");
  });
}

test("SystemExit finishes quietly and keeps preceding output @ui-fix", async ({ page }) => {
  await openRuntimePage(page, sandboxPath);
  await enterCode(page, "print('Avant')\nraise SystemExit(1)\nprint('Après')");
  await page.getByRole("button", { name: strings.run, exact: true }).click();
  await expect(page.getByRole("button", { name: strings.stop, exact: true })).toBeDisabled();
  await expect(page.getByRole("log")).toHaveText("Avant");
  await expect(page.getByText(strings.traceback)).toHaveCount(0);
});

test("Holding Right with screen focus moves a square in the sandbox @runtime", async ({ page }) => {
  await openRuntimePage(page, "./#/bac-a-sable");
  await enterCode(page, [
    "from kandinsky import fill_rect",
    "from ion import keydown, KEY_RIGHT",
    "from time import sleep",
    "x = 0",
    "fill_rect(x, 100, 5, 5, 'blue')",
    "while True:",
    "    if keydown(KEY_RIGHT) and x < 60:",
    "        fill_rect(x, 100, 5, 5, 'white')",
    "        x += 2",
    "        fill_rect(x, 100, 5, 5, 'blue')",
    "    sleep(0.02)",
  ].join("\n"));
  await page.getByRole("button", { name: strings.run, exact: true }).click();
  await expect(screen(page)).toBeFocused();
  await expect.poll(async () => {
    const [red, green, blue, alpha] = await pixel(page, 0, 100) ?? [];
    return red === 0 && green === 0 && (blue ?? 0) > 240 && alpha === 255;
  }).toBe(true);
  const square = await pixel(page, 0, 100);
  const background = await pixel(page, 0, 0);
  await page.keyboard.down("ArrowRight");
  try {
    await expect.poll(() => pixel(page, 60, 100)).toEqual(square);
  } finally {
    await page.keyboard.up("ArrowRight");
  }
  await expect.poll(() => pixel(page, 0, 100)).toEqual(background);
});
