import { readdirSync, readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { parseLesson } from "../../src/content/parse.ts";
import { strings } from "../../src/ui/strings.ts";

const directory = new URL("../../content/lessons/", import.meta.url);
const lessons = readdirSync(directory).filter((file) => file.endsWith(".md")).sort().map((file) => {
  const result = parseLesson(file, readFileSync(new URL(file, directory), "utf8"));
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
});

async function start(page: Page) {
  await page.goto("./#/lecon/00-bienvenue");
  await page.waitForFunction(() => crossOriginIsolated, undefined, { timeout: 20_000 });
  await expect(page.locator("canvas.screen")).toBeVisible();
}

function pixel(page: Page, x: number, y: number) {
  return page.locator("canvas.screen").evaluate((canvas: HTMLCanvasElement, [px, py]) =>
    Array.from(canvas.getContext("2d")!.getImageData(px, py, 1, 1).data), [x, y] as const);
}

test("all predictions explain a miss and a success without completing the challenge", async ({ page }) => {
  test.setTimeout(100_000);
  await start(page);
  expect(lessons).toHaveLength(14);
  for (const [index, lesson] of lessons.entries()) {
    if (index) await page.getByRole("link", { name: strings.next, exact: true }).click();
    await expect(page.locator("h1")).toHaveText(lesson.title);
    const prediction = page.locator(".prediction");
    await expect(prediction.locator("svg")).toBeVisible();
    const wrong = lesson.prediction.options.find((item) => !item.correct)!;
    const right = lesson.prediction.options.find((item) => item.correct)!;
    for (const item of [wrong, right]) {
      const choice = prediction.getByRole("button", { name: item.label, exact: true });
      await choice.click();
      await expect(choice).toHaveAttribute("aria-pressed", "true");
      await expect(prediction.locator("[aria-pressed=true]")).toHaveCount(1);
      await expect(prediction.getByRole("status")).toContainText(item.feedback);
      await expect(prediction).toHaveAttribute("data-verdict", item.correct ? "correct" : "retry");
    }
    await expect(prediction.locator(".answer").first()).toBeVisible();
    const hint = page.locator("details.hint");
    await hint.locator("summary").click();
    await expect(hint.locator("p")).toHaveText(lesson.hint);
    await expect(page.locator(".observation")).toContainText(lesson.observe);
    await expect(page.locator(".onward")).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  const progress = await page.evaluate(() => JSON.parse(localStorage.getItem("pdp:progress")!));
  expect(Object.values(progress)).toEqual(Array(14).fill("en-cours"));
});

test("the ruler and keyboard loupe find a single red pixel without altering the Python screen", async ({ page }) => {
  await start(page);
  const grid = page.getByRole("button", { name: strings.gridLabel });
  const canvas = page.locator("canvas.screen");
  const loupe = page.locator(".loupe");
  await expect(grid).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: strings.run, exact: true }).click();
  await expect(loupe).toBeVisible();
  await expect(loupe).toContainText("(255, 0, 0)");
  await expect(canvas).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(loupe).toContainText("x 161 · y 111");
  await expect(loupe).toContainText("(255, 255, 255)");
  await page.keyboard.press("Home");
  await expect(loupe).toContainText("x 160 · y 111");
  await page.keyboard.press("Escape");
  await expect(loupe).toBeHidden();
  await page.getByRole("button", { name: strings.down, exact: true }).click();
  await expect(loupe).toContainText("x 160 · y 112");
  await grid.click();
  await expect(grid).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator(".coordinate-grid")).toBeHidden();
  expect(await pixel(page, 160, 111)).toEqual([255, 0, 0, 255]);
  expect(await pixel(page, 0, 0)).toEqual([255, 255, 255, 255]);
});

test("a model can be played, compared and put away without revealing or replacing the draft", async ({ page }) => {
  await start(page);
  const code = "print('encore à moi')";
  const editor = page.getByRole("textbox", { name: strings.editor });
  await editor.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(code);
  await page.getByRole("button", { name: strings.showModel }).click();
  await expect(page.locator(".model-bar")).toBeInViewport();
  await expect.poll(() => pixel(page, 219, 50), { timeout: 10_000 }).toEqual([0, 0, 255, 255]);
  expect(await pixel(page, 220, 50)).toEqual([255, 255, 255, 255]);
  await expect(page.locator(".trial-bar")).toBeHidden();
  await expect(editor).toHaveText(code);
  await page.getByRole("button", { name: strings.runMine }).click();
  await expect(page.getByRole("log")).toContainText("encore à moi");
  await expect(page.locator(".model-bar")).toBeHidden();
  await expect(page.locator(".onward")).toBeHidden();
  await expect.poll(() => pixel(page, 219, 50)).toEqual([255, 255, 255, 255]);
  await page.reload();
  await expect(editor).toHaveText(code);
});

test("a pupil can cancel a looping check, change the answer and follow the next lesson", async ({ page }) => {
  await start(page);
  const editor = page.getByRole("textbox", { name: strings.editor });
  await editor.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText("while True:\n    pass");
  const verify = page.getByRole("button", { name: strings.verify, exact: true });
  await verify.click();
  await page.getByRole("button", { name: strings.cancelCheck }).click();
  await expect(page.locator(".check-result")).toHaveText(strings.checkStopped);
  await editor.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(lessons[0]!.solution);
  await verify.click();
  await expect(page.locator(".check-result")).toContainText(strings.success);
  const next = page.locator(".onward");
  await expect(next).toBeInViewport({ ratio: 1 });
  await next.click();
  await expect(page.locator("h1")).toHaveText(lessons[1]!.title);
  await expect(page.locator(".grid-toggle")).toHaveAttribute("aria-pressed", "false");
});

test("a small screen starts with the lesson and can reach each panel without resetting code", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "Uses a touch viewport.");
  await page.setViewportSize({ width: 320, height: 640 });
  await start(page);
  const nav = page.getByRole("navigation", { name: strings.workspaceNav });
  await expect(page.locator(".prediction h2")).toBeInViewport();
  const editor = page.getByRole("textbox", { name: strings.editor });
  await nav.getByText(strings.code, { exact: true }).tap();
  await expect(editor).toBeFocused();
  await expect(page.locator(".editor-toolbar")).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText("print(812)");
  await nav.getByText(strings.output).tap();
  await expect(page.locator("canvas.screen")).toBeFocused();
  await expect(page.locator(".keypad")).toBeInViewport({ ratio: 1 });
  await expect(nav.locator("[aria-current]")).toHaveText(strings.output);
  await nav.getByText(strings.challenge).tap();
  await expect(page.locator(".challenge h2")).toBeInViewport({ ratio: 1 });
  await nav.getByText(strings.lesson).tap();
  await expect(page.locator(".lesson-prose p").first()).toBeInViewport({ ratio: 1 });
  await expect(editor).toHaveText("print(812)");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test("opening a folded example preserves every character of the worked Python", async ({ page }) => {
  await page.goto("./#/lecon/12-serpentin");
  await page.waitForFunction(() => crossOriginIsolated, undefined, { timeout: 20_000 });
  const practice = page.locator(".code-example").last();
  const toggle = practice.getByRole("button", { name: strings.expandCode });
  const code = practice.locator("pre");
  await toggle.focus();
  await page.keyboard.press("Tab");
  await expect(code).toBeFocused();
  await page.keyboard.press("PageDown");
  await expect.poll(() => code.evaluate((node) => node.scrollTop)).toBeGreaterThan(0);
  await toggle.click();
  await expect(practice.getByRole("button", { name: strings.collapseCode })).toHaveAttribute("aria-expanded", "true");
  await practice.getByRole("button", { name: strings.collapseCode }).click();
  await practice.getByRole("button", { name: strings.tryCode, exact: true }).click();
  const trial = await page.evaluate(() => JSON.parse(localStorage.getItem("pdp:trial:12-serpentin")!));
  expect(trial.code).toEqual(lessons.find(({ id }) => id === "12-serpentin")!.game!.code);
});

test("aim the loupe at a single pixel even when the screen is scaled down", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await start(page);
  await page.getByRole("button", { name: strings.showModel }).click();
  await expect.poll(() => pixel(page, 219, 50), { timeout: 10_000 }).toEqual([0, 0, 255, 255]);
  await page.locator(".choose-pixel").click();
  const picker = page.getByRole("form", { name: strings.choosePixel });
  const x = picker.getByLabel("x", { exact: true });
  const y = picker.getByLabel("y", { exact: true });
  await x.fill("320");
  await y.fill("50");
  await picker.getByText(strings.aim, { exact: true }).click();
  await expect(picker.getByRole("status")).toHaveText(strings.invalidPixel);
  await expect(x).toBeFocused();
  await expect(x).toHaveAccessibleDescription(strings.invalidPixel);
  await expect(x).toHaveAttribute("aria-invalid", "true");
  await x.fill("219");
  await expect(x).not.toHaveAttribute("aria-invalid");
  await x.press("Enter");
  await expect(picker).toBeHidden();
  await expect(page.locator("canvas.screen")).toBeFocused();
  const loupe = page.locator(".loupe");
  await expect(loupe).toContainText("x 219 · y 50");
  await expect(loupe).toContainText("(0, 0, 255)");
  await page.keyboard.press("ArrowRight");
  await expect(loupe).toContainText("(255, 255, 255)");
  await expect(page.locator('.screen-readout [aria-live="polite"]')).toHaveText("x 220 · y 50 · (255, 255, 255)");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test("take the entire course with known answers and bring the last script to the guide", async ({ page }) => {
  // Synthetic navigation and runtime coverage. The ten interactive challenges remain self-assessed.
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await start(page);
  for (const lesson of lessons) {
    await test.step(lesson.id, async () => {
      await expect(page.locator("h1")).toHaveText(lesson.title);
      const editor = page.getByRole("textbox", { name: strings.editor });
      await editor.click();
      await page.keyboard.press("ControlOrMeta+a");
      await page.keyboard.insertText(lesson.solution);
      if (lesson.check) {
        await page.getByRole("button", { name: strings.verify, exact: true }).click();
      } else {
        await page.getByRole("button", { name: strings.run, exact: true }).click();
        await expect.poll(() => page.locator("canvas.screen").evaluate((screen: HTMLCanvasElement) =>
          screen.getContext("2d")!.getImageData(0, 0, 320, 222).data.some((channel) => channel !== 255)),
        { timeout: 10_000 }).toBe(true);
        await expect(page.locator(".error-hint")).toHaveCount(0);
        await page.getByRole("button", { name: strings.stop, exact: true }).click();
        await page.getByRole("button", { name: strings.complete, exact: true }).click();
      }
      await expect(page.locator(".check-result")).toHaveText(strings.success);
      await page.locator(".onward").click();
    });
  }
  await expect(page.locator(".transfer-preview pre")).toHaveText(lessons.at(-1)!.solution);
  await page.locator(".wordmark").click();
  await expect(page.locator(".course-progress")).toHaveText(strings.completed(14, 14));
  await page.reload();
  await expect(page.locator(".lesson-card[data-status=reussie]")).toHaveCount(14);
  await page.getByRole("link", { name: strings.create, exact: true }).click();
  await expect(page.locator(".draw-button")).toBeVisible();
  expect(errors).toEqual([]);
});
