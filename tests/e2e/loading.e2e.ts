import { expect, test } from "@playwright/test";
import { strings } from "../../src/ui/strings.ts";

// Keep the service worker out of this network test so Playwright can gate a dynamic import.
test.use({ serviceWorkers: "block" });
const editorBundle = /\/assets\/workspace-[^/]+\.js$/;

test("home stays light and leaving during a slow import never starts a lesson", async ({ page }) => {
  let resume!: () => void;
  const gate = new Promise<void>((resolve) => { resume = resolve; });
  let requests = 0;
  await page.route(editorBundle, async (route) => {
    requests++;
    await gate;
    await route.continue();
  });
  await page.goto("./");
  await expect(page.locator(".lesson-card")).toHaveCount(14);
  expect(requests).toBe(0);
  expect(await page.evaluate(() => performance.getEntriesByType("resource")
    .some((entry) => /(_virtual_lessons|worker-|\.wasm$)/.test(entry.name)))).toBe(false);
  const loaded = page.waitForResponse(editorBundle);
  try {
    await page.getByRole("link", { name: strings.start, exact: true }).click();
    await expect.poll(() => requests).toBe(1);
    await expect(page.getByRole("status")).toHaveText(strings.loading);
    await page.getByRole("link", { name: strings.devicePage }).click();
    await expect(page.locator("h1")).toHaveText(strings.devicePage);
  } finally {
    resume();
  }
  await (await loaded).finished();
  await page.waitForLoadState("networkidle");
  await expect(page.locator("h1")).toHaveText(strings.devicePage);
  expect(await page.evaluate(() => localStorage.getItem("pdp:progress"))).toBeNull();
  await page.getByRole("link", { name: strings.sandbox }).click();
  await expect(page.getByRole("textbox", { name: strings.editor })).toBeVisible();
});

test("an expired editor asset offers a reload and keeps the saved draft", async ({ page }) => {
  await page.route(editorBundle, (route) => route.abort());
  await page.goto("./");
  await page.evaluate(() => localStorage.setItem("pdp:code:bac-a-sable", "print(42)"));
  await page.getByRole("link", { name: strings.sandbox }).click();
  await expect(page.locator("h1")).toHaveText(strings.loadFailed);
  await page.unroute(editorBundle);
  await page.getByRole("button", { name: strings.reloadPage }).click();
  await expect(page.getByRole("textbox", { name: strings.editor })).toHaveText("print(42)");
});
