import { defineConfig } from "vite";
import { lessonContent } from "./src/content/vite-plugin.ts";

// GitHub Pages serves the site under /pixels-de-poche/.
export default defineConfig({
  plugins: [lessonContent()],
  base: "/pixels-de-poche/",
  appType: "mpa",
  worker: { format: "es" },
  build: {
    target: "es2022",
    // Let the browser use unicode-range. Even a small embedded font subset
    // would otherwise travel with the homepage CSS on every device.
    assetsInlineLimit: (file) => /\.woff2?$/.test(file) ? false : undefined,
    license: { fileName: "licenses.md" },
  },
});
