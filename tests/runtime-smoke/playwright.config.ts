import { fileURLToPath } from "node:url";
import { defineConfig } from "@playwright/test";

const cwd = fileURLToPath(new URL("../../", import.meta.url));
const port = 4178;
const baseURL = `http://127.0.0.1:${port}/pixels-de-poche/`;

export default defineConfig({
  testDir: ".",
  testMatch: "runtime.pw.ts",
  workers: 1,
  use: { browserName: "chromium", baseURL },
  webServer: {
    cwd,
    command: "pnpm exec vite build --config tests/runtime-smoke/vite.config.ts && "
      + `pnpm exec vite preview --config tests/runtime-smoke/vite.config.ts --host 127.0.0.1 --port ${port} --strictPort`,
    url: `${baseURL}tests/runtime-smoke/fixture.html`,
  },
});
