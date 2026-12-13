import { expect, test, type Page } from "@playwright/test";
import { strings } from "../../src/ui/strings.ts";

async function openClassTab(page: Page, name: string) {
  const opening = page.context().waitForEvent("page");
  await page.getByRole("link", { name }).click();
  const tab = await opening;
  await expect(tab.locator(".class-notice")).toContainText(strings.classNotice);
  await expect(tab).toHaveURL(/\?mode=classe$/);
  expect(await tab.evaluate(() => window.opener === null)).toBe(true);
  return tab;
}

function readPersonal(page: Page) {
  return page.evaluate(() => Object.fromEntries(Object.entries(localStorage)
    .filter(([key]) => key.startsWith("pdp:"))));
}

test("class tabs keep drafts on reload and separate pupils from each other and the regular course", async ({ page }) => {
  await page.goto("./");
  await page.waitForFunction(() => crossOriginIsolated, undefined, { timeout: 20_000 });
  await page.evaluate(() => {
    localStorage.setItem("pdp:progress", JSON.stringify({ "00-bienvenue": "reussie" }));
    localStorage.setItem("pdp:code:bac-a-sable", "print(71)");
    localStorage.setItem("pdp:drawing", "4".repeat(64));
  });
  const personal = await readPersonal(page);
  await page.reload();
  await expect(page.locator(".hero-start")).toHaveText(strings.continue);
  const pupil = await openClassTab(page, strings.classStart);
  await expect(pupil.locator(".hero-start")).toHaveText(strings.start);
  await pupil.locator(".hero-start").click();
  await expect(pupil.locator(".prediction")).toBeVisible();
  await pupil.locator(".site-nav a").first().click();
  const editor = pupil.getByRole("textbox", { name: strings.editor });
  await expect(editor.locator(".cm-placeholder")).toHaveText(strings.emptyEditor);
  await editor.click();
  await pupil.keyboard.insertText("print(82)");
  await pupil.getByRole("button", { name: strings.draw }).click();
  await expect(pupil.locator(".drawing-row")).toHaveText('dessin[0] = "00055000"');
  await pupil.locator(".drawing-cell").first().click();
  pupil.once("dialog", dialog => dialog.accept());
  await pupil.getByRole("button", { name: strings.drawingTry }).click();
  await expect(pupil.locator(".trial-bar")).toBeVisible();
  await pupil.reload();
  await expect(pupil.locator(".trial-bar")).toBeVisible();
  await pupil.getByRole("button", { name: strings.backToDraft }).click();
  await expect(editor).toHaveText("print(82)");
  expect(await pupil.evaluate(() => sessionStorage.getItem("pdp:drawing"))).toMatch(/^60055/);
  await pupil.locator(".wordmark").click();
  await expect(pupil.locator(".hero-start")).toHaveText(strings.resume);
  const next = await openClassTab(pupil, strings.classNext);
  await expect(next.locator(".hero-start")).toHaveText(strings.start);
  expect(await next.evaluate(() => Object.keys(sessionStorage).filter(key => key.startsWith("pdp:")))).toEqual([]);
  await next.locator(".site-nav a").first().click();
  await expect(next.locator(".cm-placeholder")).toHaveText(strings.emptyEditor);
  await next.close();
  await pupil.close();
  expect(await readPersonal(page)).toEqual(personal);
  await page.locator(".site-nav a").first().click();
  await expect(page.getByRole("textbox", { name: strings.editor })).toHaveText("print(71)");
});

test("blocked tab storage keeps the class in memory without touching personal drafts", async ({ page }) => {
  await page.goto("./");
  await page.waitForFunction(() => crossOriginIsolated, undefined, { timeout: 20_000 });
  await page.evaluate(() => localStorage.setItem("pdp:code:bac-a-sable", "print(71)"));
  await page.addInitScript(() => {
    Object.defineProperty(window, "sessionStorage", {
      get() { throw new DOMException("Storage blocked", "SecurityError"); },
    });
  });
  await page.goto("./?mode=classe#/bac-a-sable");
  const editor = page.getByRole("textbox", { name: strings.editor });
  await expect(editor.locator(".cm-placeholder")).toHaveText(strings.emptyEditor);
  await editor.click();
  await page.keyboard.insertText("print(82)");
  await expect(page.getByText(strings.unsaved, { exact: true })).toBeVisible();
  await page.locator(".wordmark").click();
  await page.locator(".site-nav a").first().click();
  await expect(editor).toHaveText("print(82)");
  expect((await readPersonal(page))["pdp:code:bac-a-sable"]).toBe("print(71)");
});
