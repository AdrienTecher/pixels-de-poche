import { expect, test, type Page } from "@playwright/test";

const screen = (page: Page) => page.locator("canvas.screen");

async function pixel(page: Page, x: number, y: number) {
  return screen(page).evaluate((canvas: HTMLCanvasElement, [px, py]) => {
    return Array.from(canvas.getContext("2d")?.getImageData(px, py, 1, 1).data ?? []);
  }, [x, y] as const);
}

test("first visit isolates the page, then lesson 00 runs", async ({ page }) => {
  await page.goto("./#/lecon/00-bienvenue");
  await expect(screen(page)).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(".screen-notice")).toHaveCount(0, { timeout: 20_000 });
  expect(await page.evaluate(() => crossOriginIsolated)).toBe(true);
  await page.getByRole("button", { name: "Exécuter", exact: true }).click();
  // Device readback replicates the high bits of RGB565, so pure red stays (255, 0, 0).
  await expect.poll(() => pixel(page, 160, 111)).toEqual([255, 0, 0, 255]);
});

test("the last project's starter draws its wall of bricks", async ({ page }) => {
  await page.goto("./#/lecon/13-rebonds");
  await expect(screen(page)).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(".screen-notice")).toHaveCount(0, { timeout: 20_000 });
  await page.getByRole("button", { name: "Exécuter", exact: true }).click();
  // First brick: fill_rect(18, 54, 52, 14, (255, 130, 0)); green 130 survives RGB565 as 130.
  await expect.poll(() => pixel(page, 44, 60), { timeout: 10_000 }).toEqual([255, 130, 0, 255]);
  // Switching lessons must start a fresh interpreter in the same page.
  await page.evaluate(() => { location.hash = "/lecon/00-bienvenue"; });
  await expect.poll(() => pixel(page, 44, 60)).toEqual([255, 255, 255, 255]);
  await page.getByRole("button", { name: "Exécuter", exact: true }).click();
  await expect.poll(() => pixel(page, 160, 111), { timeout: 10_000 }).toEqual([255, 0, 0, 255]);
  await page.screenshot({ path: `test-results/live-restart-${test.info().project.name}.png` });
});

test("code samples show <= as typed, without a ligature", async ({ page }) => {
  await page.goto("./#/lecon/13-rebonds");
  const ligatures = await page.locator(".markdown pre code").first().evaluate((node) => getComputedStyle(node).fontVariantLigatures);
  expect(ligatures).toBe("none");
});
