import { expect, test, type Page } from "@playwright/test";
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
  await expect(editor).toHaveText("");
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
  await expect(editor).toHaveText("");
  expect(await page.evaluate(() => localStorage.getItem("pdp:progress"))).toBeNull();
});
