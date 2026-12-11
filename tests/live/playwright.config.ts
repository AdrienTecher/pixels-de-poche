import { defineConfig } from "@playwright/test";

// Smoke test of the deployed site: GitHub Pages cannot send COOP/COEP, so only the live
// origin proves that the service worker isolates the page and the runtime starts there.
export default defineConfig({
  testDir: ".",
  testMatch: "*.pw.ts",
  workers: 1,
  retries: 0,
  use: {
    browserName: "chromium",
    baseURL: process.env.PDP_URL ?? "https://adrientecher.github.io/pixels-de-poche/",
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 900 } } },
    { name: "phone", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
    // WebKit stands in for Safari and iPad; it needs system libraries the dev box lacks, so CI only.
    ...(process.env.CI ? [{ name: "webkit", use: { browserName: "webkit" as const } }] : []),
  ],
});
