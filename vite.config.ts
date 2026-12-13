import { defineConfig } from "vite";
import { lessonContent } from "./src/content/vite-plugin.ts";

// GitHub Pages serves the site under /pixels-de-poche/.
export default defineConfig({
  plugins: [lessonContent()],
  base: "/pixels-de-poche/",
  appType: "mpa",
  worker: { format: "es" },
  build: { target: "es2022", license: { fileName: "licenses.md" } },
});
