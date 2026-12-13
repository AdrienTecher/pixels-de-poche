# Pixels de poche

Apprends à programmer des jeux en Python pour ta calculatrice NumWorks, directement dans ton
navigateur : https://adrientecher.github.io/pixels-de-poche/

Essaie les trois jeux, puis découvre leur code en 14 leçons. Tu peux aussi dessiner un
personnage dans le bac à sable, le déplacer avec les flèches et télécharger son programme.
L’écran virtuel exécute MicroPython avec les fonctions de `kandinsky`, `ion` et `time`
utilisées dans le cours. Vérifie le rythme du jeu sur ta calculatrice.

## Development

- `pnpm install`, then `pnpm dev`.
- `pnpm check` — strict typecheck, unit tests, and every lesson solution run headless in
  MicroPython against `content/golden.json` (`pnpm golden --update` after a deliberate change).
- `pnpm build`, `pnpm e2e` (Playwright, Chromium).
- `pnpm test:games` plays all three project examples and solutions with simulated keys.
  Add `--frames output-directory` to capture their final calculator screens.
- `pnpm covers` regenerates the three original 256 × 144 game illustrations.
- Spec: `docs/spec.md`. Lessons: `content/lessons/NN-slug.md`, format in
  `src/content/schema.ts`.

## Portable classroom copy

Run `pnpm build:portable` with uv and Python 3.12+ on the build machine. This creates a
relative build under `dist-portable/site/` and a self-contained `dist-portable/pixels-de-poche.zip`.
Run `uv run tests/portable.py` to check the local server and asset integrity.

On the teaching computer use `python3 pixels-de-poche.zip` (Windows `py pixels-de-poche.zip`)
or extract the archive and run `ouvrir.py`. The launcher needs Python 3.9+ and a recent
browser. It verifies the assets and serves only those files on `127.0.0.1:8753`. It sets
the isolation headers locally. No packages or network access are needed to play or edit.
External NumWorks links require a connection. Local drafts belong to this browser profile
and address, so download the Python file before switching computers or browser profiles.

On shared machines, start with `python3 pixels-de-poche.zip --classe` or open
`?mode=classe` in a fresh tab. The course footer offers the same option. This mode keeps
drafts, trials, drawings and progress in the tab's session storage. Reloading that tab
retains work. Use the footer link for the next pupil, download the script and close the
previous tab. Duplicating or restoring a tab can restore its data too. For confidentiality,
use separate browser profiles.

## Hosting

The site is static and deployed to GitHub Pages by `.github/workflows/pages.yml`. Pages cannot
send COOP/COEP headers, so `public/coi-serviceworker.js` adds them; the Python worker needs
`SharedArrayBuffer`.

NumWorks is a trademark of its owner; this independent project names it only to say which
calculator the course targets.
