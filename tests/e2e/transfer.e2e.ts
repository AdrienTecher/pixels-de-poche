import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { strings } from "../../src/ui/strings.ts";

test("the guide offers the active editor text even after playing the model", async ({ page }) => {
  await page.goto("./#/lecon/00-bienvenue");
  await page.waitForFunction(() => crossOriginIsolated, undefined, { timeout: 20_000 });
  const code = "print('été <b>ici</b>')\n";
  const editor = page.getByRole("textbox", { name: strings.editor });
  await editor.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(code);
  await page.getByRole("button", { name: strings.showModel }).click();
  await page.getByRole("link", { name: strings.devicePage }).click();
  await expect(page.getByRole("heading", { name: "Ton premier pixel" })).toBeVisible();
  const card = page.getByRole("complementary", { name: strings.deviceFile });
  await card.getByText(strings.deviceCode, { exact: true }).click();
  await expect(card.locator("pre")).toHaveText(code);
  await expect(card.locator("pre b")).toHaveCount(0);
  const started = page.waitForEvent("download");
  await card.getByRole("button", { name: strings.download }).click();
  const file = await started;
  expect(file.suggestedFilename()).toBe("pdp_00_bienvenue.py");
  expect(await readFile(await file.path(), "utf8")).toBe(code);
  await card.getByRole("link", { name: strings.returnToEditor }).click();
  await expect(editor).toContainText(code);
  await expect(page.locator(".model-bar")).toBeHidden();
});

test("transfer labels a trial, and a fresh visit does not expose a pupil's last program", async ({ page }) => {
  await page.goto("./#/bac-a-sable");
  await page.waitForFunction(() => crossOriginIsolated, undefined, { timeout: 20_000 });
  await page.getByRole("button", { name: strings.lighthouse }).click();
  await page.getByRole("link", { name: strings.devicePage }).click();
  await expect(page.locator(".file-label")).toContainText(strings.example);
  await expect(page.locator(".transfer-preview pre")).toContainText("def dessine_le_phare()");
  await page.reload();
  await expect(page.getByText(strings.deviceStart)).toBeVisible();
  await expect(page.locator(".transfer-preview")).toHaveCount(0);
  await expect(page.getByRole("button", { name: strings.download })).toHaveCount(0);
  await expect(page.getByText("Importation auto", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("the last self-check takes the pupil to their own game", async ({ page }) => {
  await page.goto("./#/lecon/13-rebonds");
  await page.waitForFunction(() => crossOriginIsolated, undefined, { timeout: 20_000 });
  await page.getByRole("button", { name: strings.complete }).click();
  await page.getByRole("link", { name: strings.finishCourse }).click();
  await expect(page.locator(".file-name")).toHaveText("pdp_13_rebonds.py");
  await expect.poll(() => page.locator(".transfer-art").evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0);
  await expect(page.getByRole("link", { name: strings.returnToEditor })).toHaveAttribute("href", "#/lecon/13-rebonds");
});
