import { defineConfig } from "vite";

// GitHub Pages serves the site under /pixels-de-poche/.
export default defineConfig({
  base: "/pixels-de-poche/",
  worker: { format: "es" },
  build: { target: "es2022" },
});
