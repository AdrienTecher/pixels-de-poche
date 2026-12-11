import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "**/*.e2e.ts",
  fullyParallel: false,
  workers: 1,
  use: {
    browserName: "chromium",
    baseURL: "http://localhost:4173/pixels-de-poche/",
  },
  webServer: {
    command: "pnpm build && pnpm preview",
    url: "http://localhost:4173/pixels-de-poche/",
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 900 } } },
    { name: "phone", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
});
