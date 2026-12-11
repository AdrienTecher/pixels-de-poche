# Pixels de poche — specification

A free static site (GitHub Pages, `https://adrientecher.github.io/pixels-de-poche/`) that teaches
French collège and lycée pupils (from 3e) to program games in Python for the NumWorks calculator.
Each lesson pairs short French prose with a Python editor and a virtual calculator screen running
MicroPython with the device's `kandinsky`, `ion` and `time` APIs, so code that works here works on
the calculator. Audience language: French, « tu ». Internal docs and code: English.

## 1. Runtime (`src/runtime/`) — a liftable package

Contract: `src/runtime/contract.ts` (frozen). The UI imports only `src/runtime/index.ts`, which
exports the contract plus `createRuntime(): Result<Runtime, RuntimeUnavailable>`. Nothing in
`src/runtime/` imports from `src/ui/` or `src/content/`.

### Execution model

- MicroPython 1.29 WebAssembly (`@micropython/micropython-webassembly-pyscript`, pinned), loaded with
  `loadMicroPython({ url, stdout, stderr, heapsize: 1 MiB, linebuffer: true })`. The wasm URL comes
  from a Vite `?url` import so it is fingerprinted and served under the base path.
- Every `run()` starts a **fresh Web Worker** (module worker). The main thread compiles the wasm once
  (`WebAssembly.compileStreaming`) and hands the compiled module to each worker, so a restart is fast.
  `stop()` = `worker.terminate()` + exit event "stopped". An infinite loop can never freeze the page.
- Shared memory (requires `crossOriginIsolated`; otherwise `createRuntime` returns `not-isolated`):
  - framebuffer: `SharedArrayBuffer` of 320×222×4 bytes RGBA, written by the worker, read by the
    main thread through `readFrame()` (the UI blits it on `requestAnimationFrame`, skipping
    unchanged generations). Tearing is acceptable: the device tears too;
  - control `Int32Array`: slot 0 = frame generation (Atomics.add on every draw call);
  - keys `Int32Array(KEY_SLOTS)`: 1 = down, written by `setKey`, read by `ion.keydown`.
- `time.sleep(s)` blocks the worker with `Atomics.wait` on a private slot with a timeout, never a
  busy loop. `time.monotonic()` = seconds since the run started, float.
- Shims are plain Python files in `src/runtime/shims/` (`kandinsky.py`, `ion.py`, `time.py`)
  written to the MicroPython FS before user code; they call a JS module registered as `_pdp` with
  `registerJsModule`. `time` is installed with `sys.modules['time'] = <shim>` (verified on 1.29:
  built-in `time` cannot be shadowed by a file).
- `random` and `math` are MicroPython's built-ins. `random` is seeded from `Date.now()` in the
  browser and from the lesson's `golden.seed` in golden runs.
- Errors: a `PythonError` traceback is parsed into `PyErrorInfo` (type, message, 1-based line in the
  pupil's code). Lines are reported against the pupil's code as typed: if any prelude is prepended,
  subtract it.
- `check`: after the pupil's code ends normally, the check source runs in the same globals.
  AssertionError → `{kind:"check", passed:false, message}`; no exception → `passed:true` with message
  "". Any other exception in the check is a check failure with its message.
- Event order for one run: `output*`, then either `error` or `check?`, then exactly one `exit`.

### Engine core vs. browser wiring

- `engine.ts` — environment-agnostic: takes a framebuffer `Uint8ClampedArray`, a keys `Int32Array`,
  a `Clock { now(): number; sleep(ms: number): void }`, the shim sources and an output sink; runs
  code and check, returns a `Result`. Used by the worker **and** by `scripts/golden.ts` in Node.
- `worker.ts`, `host.ts` — browser wiring (Worker, SAB, Atomics, Vite imports).

### Python API (NumWorks fidelity)

| call | behaviour |
|---|---|
| `kandinsky.color(r, g, b)` | returns the tuple `(r, g, b)` clamped to 0–255 |
| colour arguments | accept `(r,g,b)` tuple or list, `color(...)`, `"#rrggbb"`, names `"red" "green" "blue" "black" "white" "yellow" "pink" "orange" "purple" "brown" "gray"/"grey"`; anything else → `TypeError` |
| `set_pixel(x, y, c)` | ints; off-screen is a silent no-op |
| `get_pixel(x, y)` | `(r, g, b)` **RGB565-quantized**: r = (r>>3)<<3, g = (g>>2)<<2, b = (b>>3)<<3, so white reads `(248, 252, 248)`; off-screen → `(0, 0, 0)` |
| `fill_rect(x, y, w, h, c)` | clipped to the screen; negative w or h draw towards the left/top |
| `draw_string(text, x, y, color=black, background=white)` | 10×18 px cells from the committed glyph atlas, foreground/background alpha-blended; characters missing from the atlas draw as `?`; no wrapping |
| `ion.keydown(k)` | `True` while key `k` is held; all `KEY_*` constants with the values in `contract.ts` |
| `time.sleep(s)`, `time.monotonic()` | as above |

Every pixel write is quantized to RGB565 at write time, so what the canvas shows is what
`get_pixel` returns. The screen starts white at each run.

### Glyph atlas

`scripts/build-font-atlas.ts` rasterizes JetBrains Mono (from `@fontsource/jetbrains-mono`) once
in Playwright Chromium into `src/runtime/font/atlas.json` (committed): 10×18 alpha bytes per glyph
for printable ASCII and French letters (`àâäçéèêëîïôöùûüÿœæÀÂÄÇÉÈÊËÎÏÔÖÙÛÜŸŒÆ«»°€’`). Pixels are thus
deterministic across browsers and in Node.

### Golden runs (`pnpm golden`)

`scripts/golden.ts` (Node 24, type stripping) parses every `content/lessons/*.md` with
`src/content/parse.ts`, then for each lesson:
1. runs the **starter**: must not raise (cut at `golden.ms` virtual ms);
2. runs the **solution** with a virtual clock (sleep advances virtual time instantly), the scripted
   `golden.keys`, and `golden.seed`; when virtual time reaches `golden.ms` (or 2 000 000 shim calls,
   whichever first) the run is cut, which is normal for game loops;
3. runs the **check** (if any) against the solution's final state and requires it to pass;
4. hashes the framebuffer (sha256) and compares with `content/golden.json`; `--update` rewrites.
Exit code ≠ 0 on any failure, with the lesson id and reason printed.

## 2. Site (`src/ui/`, `index.html`)

Vite + TypeScript, no framework, authored CSS (`src/ui/styles/`). Hash routes so GitHub Pages needs
no rewrite: `#/` accueil · `#/lecon/<id>` · `#/bac-a-sable` · `#/sur-ta-calculatrice`.
`index.html` loads `./coi-serviceworker.js` (MIT, committed in `public/`) as the **first** script in
`<head>`; when `createRuntime()` returns `not-isolated` the UI shows a calm French message
(« Ton navigateur prépare la calculatrice… ») and the service worker reloads the page once.

Lessons: `content/lessons/*.md` compiled at build time by a Vite plugin (`src/content/vite-plugin.ts`)
into a virtual module `virtual:lessons` exporting `Lesson[]` sorted by `order`; the plugin uses
`parseLesson` and fails the build on any `ContentError`. Markdown → HTML with markdown-it at build
time; fenced `python` blocks get a small « Essayer » button that loads the snippet into the editor.
Pages other than lessons: `content/pages/sur-ta-calculatrice.md` (same markdown pipeline).

### Screens

- **Accueil** — first viewport shows the product working: the virtual calculator running a short
  built-in animation (`src/ui/demo.py`), the name, one line (« Programme tes propres jeux en Python,
  puis emporte-les sur ta NumWorks. ») and « Commencer ». Below: the course map in three parts
  (Dessiner 00–03 · Faire bouger 04–10 · Projets 11–13), one card per lesson with number, title,
  summary and progress state (pas commencée / en cours / réussie). Links to the sandbox and the
  « Sur ta calculatrice » page.
- **Leçon** — top bar (name, « Leçon N sur 13 », previous/next). Layout ≥ 1280 px: three columns,
  prose (max 62ch) | editor | calculator+console. 900–1279: prose | (calculator over editor).
  < 900: single column, calculator first, then editor, then prose. The défi card closes the prose:
  statement + « Vérifier » (when the lesson has a check) or « J'ai réussi » (otherwise).
  « Voir une solution » appears after one failed check or on demand, behind a confirm.
- **Bac à sable** — editor + calculator, nothing else.
- **Sur ta calculatrice** — how to move a script to a real NumWorks.

### Workspace (editor + calculator), shared by lesson and sandbox

- CodeMirror 6, Python language, 4-space indent, line numbers, French aria labels.
  Toolbar: Exécuter (Ctrl/Cmd+Entrée) · Arrêter · Recommencer le code (confirm) · Télécharger le .py
  · Copier. The pupil's code autosaves per lesson to localStorage (`pdp:code:<id>`); progress in
  `pdp:progress` (`{ [id]: "en-cours" | "reussie" }`).
- Calculator: an **original** device frame (never a copy of the NumWorks body or logo): rounded
  shell, dark bezel, the 320×222 canvas scaled by an integer factor where room allows
  (`image-rendering: pixelated`), and an on-screen pad: D-pad + OK + EXE + BACK (pointer events,
  hold = key down). The canvas is focusable (`tabindex=0`); only when it has focus do keys go to
  the program: arrows → arrow keys, Entrée → EXE, Espace → OK, Échap/Retour arrière → BACK /
  BACKSPACE. Running a program focuses the screen. Blur → `releaseAllKeys()`.
- **Signature: the coordinate loupe.** Hovering (or touch-holding) the screen shows a magnifier of
  11×11 device pixels at 12 px each, the centre pixel ringed in the accent, with a mono readout
  `x 160 · y 111` and the pixel's `(r, g, b)`. It teaches the coordinate system of lesson 0. A
  static readout line under the screen mirrors it for keyboard and screen-reader users.
- Console under the screen: `print` output, and errors as a French hint first, the raw traceback
  folded below. The faulty line is highlighted in the editor. Hints (`src/ui/error-hints.ts`) cover
  at least SyntaxError, IndentationError, NameError (name extracted), TypeError, ValueError,
  ZeroDivisionError, IndexError, ImportError, AttributeError, KeyboardInterrupt, MemoryError.

### Design system (tokens in `src/ui/styles/tokens.css`)

Classroom-dense: structure for cognitive load, warmth so lessons stick. Rich in craft, minimal in
presentation; no emoji, no decorative gradients.

- Paper `#F4EFE4`, raised paper `#FBF8F1`, panel `#EBE4D4`, rule `#D8CFBC`, ink `#1B1A17`,
  ink-2 `#5B564B`. One accent, cobalt `#2B3BD9` (actions, links, focus ring, loupe); success
  `#1F7A4D` and error `#B3261E` carry state only.
- Type: Atkinson Hyperlegible (prose, 17/1.6; headings bold, tight tracking), JetBrains Mono (code,
  readouts; tabular numerals). Self-hosted via `@fontsource`, latin + latin-ext, no third-party
  font requests.
- Cards and the calculator shell lift with a coloured depth shadow (a soft cobalt-tinted offset
  shadow), never a coloured left border.
- Calculator: shell `#FDFCF8`, bezel `#22211E` radius 14 px, keys with a 2 px pressed travel.
- Motion: on Exécuter, a 180 ms scan sweep across the screen; on check success, a « Réussi » stamp
  in success green that settles with a small overshoot. `prefers-reduced-motion` removes both.
- Accessibility: visible focus everywhere (2 px cobalt ring, 2 px offset), contrast AA, every
  control reachable by keyboard, French `lang="fr"`, aria-live console.

## 3. Course

14 lessons, French. Python must run on a real NumWorks: only `kandinsky`, `ion`, `time`,
`random`, `math`; **no f-strings** (older firmwares lack them), no `:=`, no type hints, no
classes before lesson 12 (none needed). Games are original genre pieces, never copies of a named
game. Interactive solutions pace themselves with `time.sleep`.

| id | title (working) | kind | idea |
|---|---|---|---|
| 00-bienvenue | Ton premier pixel | dessin | screen 320×222, (x, y), y goes down, set_pixel, color, a line |
| 01-rectangles | Rectangles et couleurs | dessin | fill_rect, RGB mixing, a flag or a house |
| 02-texte | Écrire à l'écran | dessin | draw_string, colours, background, str() + concatenation for numbers |
| 03-boucles | Boucles pour dessiner | dessin | nested for, grid, gradient, checkerboard |
| 04-animer | Animer | interactif | erase–redraw, sleep, a square crossing the screen |
| 05-touches | Lire les touches | interactif | while True, ion.keydown, show which key is held |
| 06-deplacer | Un personnage qui se déplace | interactif | x/y + speed, arrow keys, screen edges, no trail |
| 07-chute | Des objets qui tombent | interactif | lists of positions, random.randint, respawn at top |
| 08-collisions | Quand deux rectangles se touchent | interactif | AABB test as a function, react to a hit |
| 09-score | Score, vies, fin de partie | interactif | state variables, draw_string score, game-over screen, replay with OK |
| 10-cadence | Une vitesse qui ne dépend pas de la machine | interactif | monotonic, fixed timestep, why the calculator is slower than the browser |
| 11-cueillette | Projet : La cueillette | projet | catch falling fruit in a basket, rotten ones cost a life |
| 12-serpentin | Projet : Serpentin | projet | a growing snake on a grid (genre), food, self-collision |
| 13-rebonds | Projet : Rebonds | projet | paddle, ball, wall of bricks (genre), levels |

Lesson 00 is the voice and format exemplar.
