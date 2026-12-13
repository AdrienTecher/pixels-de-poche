import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { drawingCode, mascot } from "../../src/ui/drawing.ts";
import { strings } from "../../src/ui/strings.ts";

async function open(page: Page) {
  await page.goto("./#/bac-a-sable");
  await page.waitForFunction(() => crossOriginIsolated, undefined, { timeout: 20_000 });
  await expect(page.locator("canvas.screen")).toBeVisible();
}

function pixel(page: Page, x: number, y: number) {
  return page.locator("canvas.screen").evaluate((canvas: HTMLCanvasElement, [px, py]) =>
    Array.from(canvas.getContext("2d")!.getImageData(px, py, 1, 1).data), [x, y] as const);
}

test("the lighthouse and the three games are optional, editable sandbox examples", async ({ page }) => {
  await open(page);
  const editor = page.getByRole("textbox", { name: strings.editor });
  const shelf = page.getByRole("group", { name: strings.exampleList });
  await expect(editor.locator(".cm-placeholder")).toHaveText(strings.emptyEditor);
  await expect(shelf.getByRole("button")).toHaveCount(4);
  await shelf.getByRole("button", { name: strings.lighthouse }).click();
  await expect(editor).toContainText("lumiere = (248, 216, 112)");
  await page.getByRole("button", { name: strings.run, exact: true }).click();
  await expect.poll(() => pixel(page, 0, 0), { timeout: 10_000 }).toEqual([41, 48, 123, 255]);
  for (const game of ["La cueillette", "Serpentin", "Rebonds"]) {
    await shelf.getByRole("button", { name: game }).click();
    await expect(editor).toContainText("from ion import *");
    await expect(page.getByRole("button", { name: strings.stop, exact: true })).toBeDisabled();
  }
  await page.getByRole("button", { name: strings.backToDraft }).click();
  await expect(editor.locator(".cm-placeholder")).toHaveText(strings.emptyEditor);
  expect(await page.evaluate(() => localStorage.getItem("pdp:progress"))).toBeNull();
});

test("draw with the keyboard, reload, run, steer and download without replacing an earlier draft", async ({ page }) => {
  await open(page);
  const draft = "print('mon brouillon')";
  const editor = page.getByRole("textbox", { name: strings.editor });
  await editor.click();
  await page.keyboard.insertText(draft);
  const openStudio = page.getByRole("button", { name: strings.draw });
  await openStudio.click();
  const dialog = page.getByRole("dialog", { name: strings.drawing });
  const play = dialog.getByRole("button", { name: strings.drawingTry });
  const cells = dialog.locator(".drawing-cell");
  await dialog.getByRole("button", { name: strings.drawingClear }).click();
  await expect(play).toBeDisabled();
  await cells.first().focus();
  await page.keyboard.press("6");
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await expect(cells.nth(9)).toBeFocused();
  await page.keyboard.press("4");
  await page.keyboard.press("Enter");
  await expect(dialog.locator(".drawing-row")).toHaveText('dessin[1] = "04000000"');
  await page.keyboard.press("ControlOrMeta+z");
  await expect(dialog.locator(".drawing-row")).toHaveText('dessin[1] = "00000000"');
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(page.getByRole("log", { includeHidden: true })).not.toContainText("mon brouillon");
  await page.keyboard.press("Escape");
  await expect(openStudio).toBeFocused();
  await page.reload();
  await openStudio.click();
  await expect(dialog.locator(".drawing-row")).toHaveText('dessin[0] = "60000000"');
  page.once("dialog", (confirmation) => confirmation.dismiss());
  await play.click();
  await expect(dialog).toBeVisible();
  page.once("dialog", (confirmation) => confirmation.accept());
  await play.click();
  await expect(dialog).not.toBeVisible();
  await expect(page.locator("canvas.screen")).toBeFocused();
  await expect.poll(() => pixel(page, 144, 95), { timeout: 10_000 }).toEqual([255, 101, 74, 255]);
  await page.keyboard.down("ArrowRight");
  try {
    await expect.poll(() => pixel(page, 144, 95)).toEqual([255, 255, 255, 255]);
  } finally {
    await page.keyboard.up("ArrowRight");
  }
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: strings.download }).click();
  const program = await downloaded;
  // CodeMirror renders only the visible rows on a small screen.
  const contents = await readFile(await program.path(), "utf8");
  expect(contents).toContain('"60000000",');
  expect(contents).toContain("if keydown(KEY_LEFT)");
  await page.getByRole("button", { name: strings.backToDraft }).click();
  await expect(editor).toHaveText(draft);
  await expect(page.getByRole("button", { name: strings.stop, exact: true })).toBeDisabled();
});

test("short phones fit the drawing tools and keep the keys beside the running picture", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Uses a touch viewport.");
  await open(page);
  for (const [width, height] of [[320, 568], [568, 320], [844, 390]] as const) {
    await page.setViewportSize({ width, height });
    await page.getByRole("button", { name: strings.draw }).tap();
    const play = page.getByRole("button", { name: strings.drawingTry });
    await expect(page.locator(".drawing-grid")).toBeInViewport({ ratio: 1 });
    await expect(page.locator(".palette")).toBeInViewport({ ratio: 1 });
    await expect(play).toBeInViewport({ ratio: 1 });
    await play.tap();
    await expect.poll(() => pixel(page, 156, 95), { timeout: 10_000 }).toEqual([255, 207, 74, 255]);
    const picture = page.locator("canvas.screen");
    const arrows = page.locator(".d-pad");
    await expect(picture).toBeInViewport({ ratio: 1 });
    await expect(arrows).toBeInViewport({ ratio: 1 });
    await expect(page.locator(".action-keys")).toBeInViewport({ ratio: 1 });
    await expect(page.locator(".panel-nav [aria-current]")).toHaveText(strings.output);
    const nav = await page.locator(".panel-nav").boundingBox();
    const display = await picture.boundingBox();
    const pad = await arrows.boundingBox();
    if (!nav || !display || !pad) throw new Error("Missing screen controls");
    expect(display.y).toBeGreaterThanOrEqual(nav.y + nav.height);
    if (width > height) expect(pad.x + pad.width).toBeLessThanOrEqual(display.x);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await page.getByRole("button", { name: strings.backToDraft }).tap();
  }
});

test("one swipe paints a connected stroke, and one undo removes it", async ({ page, context, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 640 });
  await open(page);
  await page.getByRole("button", { name: strings.draw }).click();
  const studio = page.getByRole("dialog", { name: strings.drawing });
  await expect(studio.getByRole("button", { name: strings.drawingTry })).toBeInViewport({ ratio: 1 });
  await studio.getByRole("button", { name: strings.drawingClear }).click();
  const bounds = await studio.locator(".drawing-grid").boundingBox();
  if (!bounds) throw new Error("Missing grid");
  const x = bounds.x + bounds.width / 16;
  const y = bounds.y + bounds.height / 16;
  const end = x + bounds.width * 7 / 8;
  if (isMobile) {
    const session = await context.newCDPSession(page);
    await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: end, y }] });
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await session.detach();
  } else {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(end, y);
    await page.mouse.up();
  }
  await expect(studio.locator(".drawing-row")).toHaveText('dessin[0] = "66666666"');
  await studio.getByRole("button", { name: strings.drawingUndo }).click();
  await expect(studio.locator(".drawing-row")).toHaveText('dessin[0] = "00000000"');
  await studio.getByRole("button", { name: strings.drawingRestore }).click();
  await expect(studio.getByRole("button", { name: strings.drawingTry })).toBeEnabled();
});

test("when storage is blocked a drawing and the original code survive local navigation", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() { throw new DOMException("Storage blocked", "SecurityError"); },
    });
  });
  await open(page);
  const editor = page.getByRole("textbox", { name: strings.editor });
  await editor.click();
  await page.keyboard.insertText("print(123)");
  await expect(page.getByText(strings.unsaved, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: strings.draw }).click();
  const dialog = page.getByRole("dialog", { name: strings.drawing });
  await dialog.locator(".drawing-cell").first().click();
  await expect(dialog.getByText(strings.unsavedDrawing)).toBeVisible();
  await page.keyboard.press("Escape");
  await page.locator(".wordmark").click();
  await page.getByRole("link", { name: strings.sandbox }).click();
  await expect(editor).toHaveText("print(123)");
  await expect(page.getByText(strings.unsaved, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: strings.draw }).click();
  await expect(dialog.getByText(strings.unsavedDrawing)).toBeVisible();
  await expect(dialog.locator(".drawing-row")).toHaveText('dessin[0] = "60055000"');
});

test("a full browser keeps the trial and the original even after a reload", async ({ page }) => {
  await open(page);
  const editor = page.getByRole("textbox", { name: strings.editor });
  await editor.click();
  await page.keyboard.insertText("print(42)");
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: strings.lighthouse }).click();
  await expect(editor).toContainText("lumiere = (248, 216, 112)");
  await page.evaluate(() => {
    Storage.prototype.setItem = () => { throw new DOMException("Full", "QuotaExceededError"); };
  });
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: strings.keepTrial }).click();
  await expect(page.getByText(strings.keepFailed)).toBeVisible();
  await expect(page.getByText(strings.kept)).toHaveCount(0);
  await page.reload();
  await expect(editor).toContainText("lumiere = (248, 216, 112)");
  await page.getByRole("button", { name: strings.backToDraft }).click();
  await expect(editor).toHaveText("print(42)");
});

test("the painted cells still represent the palette when system colours are forced", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
  await open(page);
  await page.getByRole("button", { name: strings.draw }).click();
  const dialog = page.getByRole("dialog", { name: strings.drawing });
  const cell = dialog.locator(".drawing-cell").first();
  const swatch = dialog.locator(".ink").nth(6);
  await cell.click();
  await expect(cell).toHaveCSS("background-color", "rgb(255, 101, 74)");
  await expect(swatch).toHaveCSS("background-color", "rgb(255, 101, 74)");
  await expect(cell).toHaveAccessibleName(/Corail/);
});

test("Visual baseline — drawing in the sandbox", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: strings.draw }).click();
  await page.mouse.move(0, 0);
  await page.evaluate(() => document.fonts.ready);
  await expect(page).toHaveScreenshot("drawing.png", { animations: "disabled" });
});

test("reopen a character, undo its import and play only the regenerated drawing", async ({ page }) => {
  await open(page);
  const file = drawingCode("6" + mascot.slice(1));
  await page.locator('input[type="file"]').setInputFiles({
    name: "personnage.py", mimeType: "text/x-python", buffer: Buffer.from("print(812)\n" + file),
  });
  await expect(page.getByText(strings.readFileFirst)).toBeVisible();
  await page.getByRole("button", { name: strings.draw }).click();
  const dialog = page.getByRole("dialog", { name: strings.drawing });
  const load = dialog.getByRole("button", { name: strings.loadDrawing });
  const row = dialog.locator(".drawing-row");
  await expect(row).toHaveText('dessin[0] = "00055000"');
  await load.click();
  await expect(row).toHaveText('dessin[0] = "60055000"');
  await expect(load).toBeDisabled();
  await dialog.getByRole("button", { name: strings.drawingUndo }).click();
  await expect(row).toHaveText('dessin[0] = "00055000"');
  await load.click();
  await dialog.getByRole("button", { name: strings.drawingTry }).click();
  await expect.poll(() => pixel(page, 144, 95), { timeout: 10_000 }).toEqual([255, 101, 74, 255]);
  await expect(page.getByRole("log")).toHaveText(strings.consoleEmpty);
  await expect(page.getByRole("textbox", { name: strings.editor })).not.toContainText("print(812)");
  await page.reload();
  await page.getByRole("button", { name: strings.draw }).click();
  await expect(row).toHaveText('dessin[0] = "60055000"');
  await expect(load).toBeHidden();
});

test("reopen a local file as an unexecuted trial and return to the original draft", async ({ page }) => {
  await open(page);
  const editor = page.getByRole("textbox", { name: strings.editor });
  await editor.click();
  await page.keyboard.insertText("print('avant')");
  const openFile = page.getByRole("button", { name: strings.openFile });
  const choose = page.waitForEvent("filechooser");
  await openFile.click();
  await (await choose).setFiles({ name: "no.py", mimeType: "text/plain", buffer: Buffer.from([0, 7]) });
  await expect(page.getByText(strings.unreadableFile)).toBeVisible();
  await expect(editor).toContainText("print('avant')");
  const input = page.locator('input[type="file"]');
  const file = { name: "poche.py", mimeType: "text/x-python", buffer: Buffer.from("print('été')\r\n") };
  const dismissed = page.waitForEvent("dialog").then((dialog) => dialog.dismiss());
  await input.setInputFiles(file);
  await dismissed;
  await expect(editor).toContainText("print('avant')");
  const accepted = page.waitForEvent("dialog").then((dialog) => dialog.accept());
  await input.setInputFiles(file);
  await accepted;
  await expect(page.getByText(strings.readFileFirst)).toBeVisible();
  await expect(editor).toContainText("print('été')");
  await expect(page.getByRole("log")).toHaveText(strings.consoleEmpty);
  await page.reload();
  await expect(page.locator(".trial-bar")).toContainText(strings.file);
  await expect(page.getByRole("log")).toHaveText(strings.consoleEmpty);
  await page.getByRole("button", { name: strings.run, exact: true }).click();
  await expect(page.getByRole("log")).toContainText("été");
  await page.getByRole("button", { name: strings.backToDraft }).click();
  await expect(editor).toContainText("print('avant')");
});
