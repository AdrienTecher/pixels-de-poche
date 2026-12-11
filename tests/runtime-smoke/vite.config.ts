import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import site from "../../vite.config.ts";

export default defineConfig({
  ...site,
  root: fileURLToPath(new URL("../../", import.meta.url)),
  publicDir: false,
  build: {
    ...site.build,
    outDir: "dist/runtime-smoke",
    rolldownOptions: { input: fileURLToPath(new URL("fixture.html", import.meta.url)) },
  },
  preview: {
    headers: {
      "Cross-Origin-Opener-Policy": "same-origin",
      "Cross-Origin-Embedder-Policy": "require-corp",
    },
  },
});
