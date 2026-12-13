import { expect, test, type Page } from "@playwright/test";
import { strings } from "../../src/ui/strings.ts";

async function openHome(page: Page) {
  await page.goto("./");
  await page.waitForFunction(() => crossOriginIsolated, undefined, { timeout: 20_000 });
  await expect(page.getByRole("button", { name: strings.playTitle("La cueillette") })).toBeVisible();
}

function pixel(page: Page, x: number, y: number) {
  return page.locator("dialog canvas.screen").evaluate((screen: HTMLCanvasElement, [px, py]) =>
    Array.from(screen.getContext("2d")!.getImageData(px, py, 1, 1).data), [x, y] as const);
}

for (const project of [
  { title: "La cueillette", id: "11-cueillette", x: 140, y: 189, rgb: [0, 0, 255, 255] },
  // Sample the gutter so a randomly placed seed can never cover the background.
  { title: "Serpentin", id: "12-serpentin", x: 47, y: 43, rgb: [239, 243, 239, 255] },
  { title: "Rebonds", id: "13-rebonds", x: 44, y: 60, rgb: [255, 130, 0, 255] },
]) {
  test(`play ${project.title} before opening the lesson`, async ({ page }) => {
    const { title, id, x, y, rgb } = project;
    const draft = "print('mon jeu')";
    await openHome(page);
    await page.evaluate(({ id, draft }) => localStorage.setItem(`pdp:code:${id}`, draft), { id, draft });
    const picker = page.getByRole("button", { name: title, exact: true });
    const start = page.getByRole("button", { name: strings.playTitle(title) });
    await picker.click();
    await expect(picker).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".game-cover")).toHaveJSProperty("naturalWidth", 256);
    await start.click();
    const modal = page.getByRole("dialog", { name: title });
    await expect(modal).toBeVisible();
    await expect(modal.locator(".screen")).toBeFocused();
    await expect.poll(() => pixel(page, x, y), { timeout: 10000 }).toEqual(rgb);
    await expect(modal.locator(".keypad")).toBeInViewport({ ratio: 1 });
    if (id === "11-cueillette") {
      await page.keyboard.down("ArrowRight");
      await expect.poll(() => pixel(page, x, y)).toEqual([255, 255, 255, 255]);
      await page.keyboard.up("ArrowRight");
      await modal.getByRole("button", { name: strings.replay }).click();
      await expect.poll(() => pixel(page, x, y), { timeout: 10000 }).toEqual(rgb);
    }
    await page.keyboard.press("Escape");
    await expect(modal).toHaveCount(0);
    await expect(start).toBeFocused();
    expect(await page.evaluate(() => localStorage.getItem("pdp:progress"))).toBeNull();
    await start.click();
    await page.getByRole("link", { name: strings.buildGame }).click();
    await expect(page).toHaveURL(new RegExp(`#/lecon/${id}$`));
    await expect(page.locator("dialog")).toHaveCount(0);
    await expect(page.getByRole("textbox", { name: strings.editor })).toHaveText(draft);
  });
}

test("the course resumes and offers the sandbox only after all lessons are complete", async ({ page }) => {
  await openHome(page);
  await page.locator(".lesson-card").nth(5).click();
  await page.locator(".wordmark").click();
  await page.reload();
  await page.getByRole("link", { name: strings.resume, exact: true }).click();
  await expect(page).toHaveURL(/05-touches$/);
  await page.getByRole("button", { name: strings.complete }).click();
  await page.locator(".wordmark").click();
  await expect(page.locator(".hero-start")).toHaveAttribute("href", "#/lecon/06-deplacer");
  await page.locator(".lesson-card").evaluateAll((cards) => {
    const ids = cards.map((card) => card.getAttribute("href")!.split("/").at(-1));
    localStorage.setItem("pdp:progress", JSON.stringify(Object.fromEntries(ids.map((id) => [id, "reussie"]))));
  });
  await page.reload();
  await expect(page.locator(".course-progress")).toHaveText(strings.completed(14, 14));
  await page.getByRole("link", { name: strings.create, exact: true }).click();
  await expect(page).toHaveURL(/bac-a-sable$/);
});
