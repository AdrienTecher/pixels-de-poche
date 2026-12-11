# Pixels de poche

Apprends à programmer des jeux en Python pour ta calculatrice NumWorks, directement dans ton
navigateur : https://adrientecher.github.io/pixels-de-poche/

Chaque leçon associe un court texte, un éditeur Python et un écran de calculatrice virtuel qui
fait tourner MicroPython avec les modules `kandinsky`, `ion` et `time` de la calculatrice. Un
programme qui marche ici marche sur ta NumWorks.

## Development

- `pnpm install`, then `pnpm dev`.
- `pnpm check` — strict typecheck, unit tests, and every lesson solution run headless in
  MicroPython against `content/golden.json` (`pnpm golden --update` after a deliberate change).
- `pnpm build`, `pnpm e2e` (Playwright, Chromium).
- Spec: `docs/spec.md`. Lessons: `content/lessons/NN-slug.md`, format in
  `src/content/schema.ts`.

The site is static and deployed to GitHub Pages by `.github/workflows/pages.yml`. Pages cannot
send COOP/COEP headers, so `public/coi-serviceworker.js` adds them; the Python worker needs
`SharedArrayBuffer`.

NumWorks is a trademark of its owner; this independent project names it only to say which
calculator the course targets.
