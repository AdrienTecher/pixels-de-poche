import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const width = 10;
const height = 18;
const ascii = Array.from({ length: 95 }, (_, index) => String.fromCharCode(32 + index)).join("");
const chars = ascii + "àâäçéèêëîïôöùûüÿœæÀÂÄÇÉÈÊËÎÏÔÖÙÛÜŸŒÆ«»°€’";

function fontData(subset: string): string {
  const path = new URL(
    `../node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-${subset}-400-normal.woff2`,
    import.meta.url,
  );
  return `data:font/woff2;base64,${readFileSync(path).toString("base64")}`;
}

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const glyphs = await page.evaluate(async ({ width, height, chars, latin, extended }) => {
    for (const [family, url] of [["AtlasLatin", latin], ["AtlasExtended", extended]] as const) {
      document.fonts.add(await new FontFace(family, `url(${url})`).load());
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("Could not create the glyph rasterizer");
    context.font = "400 15px AtlasLatin, AtlasExtended";
    context.textAlign = "center";
    context.textBaseline = "alphabetic";

    return Object.fromEntries(Array.from(chars, (char) => {
      context.clearRect(0, 0, width, height);
      context.fillText(char, width / 2, 14);
      const rgba = context.getImageData(0, 0, width, height).data;
      const alpha = Array.from({ length: width * height }, (_, i) => rgba[i * 4 + 3]!);
      return [char, btoa(String.fromCharCode(...alpha))];
    }));
  }, { width, height, chars, latin: fontData("latin"), extended: fontData("latin-ext") });
  writeFileSync(
    new URL("../src/runtime/font/atlas.json", import.meta.url),
    JSON.stringify({ width, height, glyphs }, null, 2) + "\n",
  );
} finally {
  await browser.close();
}
