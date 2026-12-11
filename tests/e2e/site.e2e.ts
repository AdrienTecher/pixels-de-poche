import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { strings } from "../../src/ui/strings.ts";

const lessonPath = "./#/lecon/00-bienvenue";
const codeKey = "pdp:code:00-bienvenue";
const lessonTitle = "Ton premier pixel";
const starter = "from kandinsky import *\n\nset_pixel(160, 111, color(255, 0, 0))\n";
const edited = "print('Salut !')\nprint(12)\n";

const editor = (page: Page) => page.getByRole("textbox", { name: strings.editor });
const screen = (page: Page) => page.locator("canvas.screen");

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

test("Course map opens lesson 00 and records progress on return", async ({ page }) => {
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

test("Examples require confirmation before replacing modified code", async ({ page }) => {
  await page.goto(lessonPath);
  await enterCode(page, edited);
  const example = page.getByRole("button", { name: strings.tryCode }).last();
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
});

test("Loupe samples the top-left pixel of the idle screen", async ({ page }) => {
  await openRuntimePage(page, lessonPath);
  await screen(page).hover({ position: { x: 0.5, y: 0.5 } });
  const loupe = page.locator(".loupe");
  await expect(loupe).toBeVisible();
  await expect(loupe).toContainText("x 0 · y 0");
  // The calculator stores colours in RGB565: white reads back as (248, 252, 248).
  await expect(loupe).toContainText("(248, 252, 248)");
  await expect(page.locator(".screen-readout")).toContainText("x 0 · y 0");
});

test("Touch holds open the loupe and releasing closes it", async ({ page, context }) => {
  await page.goto(lessonPath);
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
  await page.goto(lessonPath);
  const controls = page.locator('a[href], button, canvas[tabindex="0"], [contenteditable="true"]');
  const count = await controls.count();
  expect(count).toBeGreaterThan(15);
  await controls.evaluateAll((elements) => {
    for (const [index, control] of elements.entries()) control.setAttribute("data-tab-index", String(index));
  });
  const reached = new Set<string>();
  for (let index = 0; index < count + 8; index += 1) {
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

test.describe("without cross-origin isolation", () => {
  // Blocking the service worker keeps COOP/COEP off, as on a first visit before it takes over.
  test.use({ serviceWorkers: "block" });

  test("Sandbox works independently and explains the missing runtime", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("./");
    await page.getByRole("link", { name: strings.sandbox }).click();
    await expect(page.getByRole("heading", { name: strings.sandbox })).toBeVisible();
    await expect(page.getByText(strings.unavailable["not-isolated"][0], { exact: true })).toBeVisible();
    await enterCode(page, edited);
    await page.keyboard.press("ControlOrMeta+Enter");
    await expect(screen(page)).toBeFocused();
    await page.reload();
    await expect(editor(page)).toContainText("print('Salut !')");
    // Playwright's blocked register() resolves to undefined, which no browser does; coi-serviceworker trips on it.
    expect(errors.filter((message) => !message.includes("reading 'scope'"))).toEqual([]);
  });

  test("Visual baseline — home", async ({ page }) => {
    await page.goto("./");
    await page.evaluate(() => document.fonts.ready);
    await expect.poll(() => pixel(page, 0, 0)).toEqual([40, 48, 120, 255]);
    await expect(page).toHaveScreenshot("home.png", { animations: "disabled" });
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

test("Exécuter draws lesson 00’s red pixel @runtime", async ({ page }) => {
  await openRuntimePage(page, lessonPath);
  await page.getByRole("button", { name: strings.run, exact: true }).click();
  await expect.poll(() => pixel(page, 160, 111)).toEqual([248, 0, 0, 255]);
});

test("Vérifier reports failure, then accepts the solution and saves success @runtime", async ({ page }) => {
  await openRuntimePage(page, lessonPath);
  const verify = page.getByRole("button", { name: strings.verify, exact: true });
  await verify.click();
  await expect(page.getByRole("status").filter({ hasText: "Il manque du bleu" })).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: strings.showSolution }).click();
  await verify.click();
  await expect(page.getByRole("status").filter({ hasText: strings.success })).toBeVisible();
  await page.getByRole("link", { name: strings.backToCourse }).click();
  await expect(page.getByRole("link", { name: new RegExp(lessonTitle) })).toContainText(strings.progress.reussie);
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
  await expect.poll(() => pixel(page, 0, 100)).toEqual([0, 0, 248, 255]);
  await page.keyboard.down("ArrowRight");
  try {
    await expect.poll(() => pixel(page, 60, 100)).toEqual([0, 0, 248, 255]);
  } finally {
    await page.keyboard.up("ArrowRight");
  }
  await expect.poll(() => pixel(page, 0, 100)).toEqual([248, 252, 248, 255]);
});
