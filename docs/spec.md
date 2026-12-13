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

Each run starts a fresh module worker with the pinned MicroPython 1.29 pyscript package.
Vite fingerprints the wasm URL. The package's public `loadMicroPython` accepts a URL and creates
its own Emscripten module. It has no argument for a compiled `WebAssembly.Module`. Each worker
therefore loads and instantiates through that URL. A worker script or wasm load/compile failure
emits `LoadError` with `line: null`.

The host requires cross-origin isolation and shares three kinds of data with its worker.

- The screen starts white. The interpreter stores 320 × 222 RGB565 pixels and publishes
  their expanded RGBA values into shared memory. Control slot 0 counts draw operations.
  The UI reads changed generations on animation frames.
- The key array holds the current state of each key. A BACK press also sets a per-run latch in
  control slot 1 and wakes a sleeping worker. The latch survives a quick press and release.
  The VM checks for interruption even inside Python-only loops. An uncaught `KeyboardInterrupt`
  reports the pupil's current line and ends the run. `keydown(KEY_BACK)` always returns false.
- The worker writes output bytes directly into a 16 KiB shared buffer. At capacity it blocks in
  `Atomics.wait` until the host acknowledges bytes. VM callbacks and shim calls request delivery
  about every 30 ms, including for unterminated lines. Sleep and completion request immediate
  delivery. The host drains published bytes before reporting an error, a normal exit or a Stop.
  It decodes UTF-8 across chunks. The console renders on animation frames and retains up to 400
  lines, with a 65,536 UTF-16 code-unit limit for long lines.

Stop terminates the worker and emits one `exit` with reason `stopped`. For a completed run,
output precedes the optional `check` or `error` event and the single `exit` event. A traceback
reports the 1-based line in the original pupil source.

### Engine and Python environment

`engine.ts` serves both the browser worker and the Node golden runner. Callers supply the clock,
keys, framebuffer, shim sources and output sink. The worker blocks in `Atomics.wait` during
sleep. The golden clock advances instantly. Browser runs seed `random` from the current time.
Golden runs use the lesson seed. Each run also derives an uptime between 100 and 10,000 seconds
from its seed and adds elapsed time to it for `time.monotonic()`.

The engine installs the Python shims and replaces the built-in `time` entry in `sys.modules`
before restricting pupil imports. The page supports `math`, `cmath`, `random`, `kandinsky`,
`ion` and `time`. Imports of `turtle`, `matplotlib.pyplot`, `numpy` and `ulab` raise
`ImportError` explaining that the module is unavailable on this page. Other unsupported
imports also raise `ImportError`, including dynamic imports and modules already loaded by
the shims. Calling `input()` raises `RuntimeError` with a message about console input.

The source scan reports an f-string as a `SyntaxError` on its first line. Assignment expressions
(`:=`) work in pupil programs. The lesson linter excludes them as a teaching rule. In the supplied
Epsilon sources, `epsilon/python/src/py/mpconfig.h:881` defines `MICROPY_PY_FSTRINGS` as 0 and
line 886 defines `MICROPY_PY_ASSIGN_EXPR` as 1. The port's `mpconfigport.h` inherits both.

After pupil code finishes, the engine binds `get_pixel` for the check and executes it in the same
globals. A successful check returns an empty message. An `AssertionError` supplies its message.
Any other exception fails the check with an empty UI message. The engine retains the raw check
traceback for the golden report.

### Memory

The interpreter starts with a 1 MiB Python heap inside Wasm linear memory. In the pinned build,
a loop that repeatedly replaces a 320-element list retains roughly 1,328 bytes per iteration.
In-run collection from Python and from a JavaScript callback, a lower GC threshold, and the async
execution entry point all left allocations growing in the local probes.

A run refuses Wasm growth that could exceed 64 MiB, including the allocator's 20% growth
allowance. It reports `MemoryError` with the message `Program memory limit reached`. The
loader constructs its own Wasm imports. During instantiation the engine wraps the interpreter's
`emscripten_resize_heap` import and restores the native instantiation functions before pupil
code runs. The limit applies before a large allocation can touch new pages.

Run `pnpm golden --memory` to print the peak Wasm linear-memory bytes from the Node engine. The run used each
solution's golden seed and key schedule once, then kept the final key state. Linear memory only
grows, so its final size is its peak. The ceiling is nearly four times the largest measured peak.

| Lesson solutions | Virtual play observed | Peak bytes for each solution |
|---|---|---:|
| 00 Bienvenue, 01 Rectangles, 02 Texte, 03 Boucles | Finished drawing at 0 ms | 16,973,824 |
| 04 Animer, 05 Touches, 06 Déplacer, 07 Chute, 08 Collisions | 600,000 ms each | 16,973,824 |
| 09 Score, 10 Cadence, 11 Cueillette, 12 Serpentin, 13 Rebonds | 600,000 ms each | 16,973,824 |

### Python API

Kandinsky, ion and time functions accept positional arguments only. Integer coordinates and
rectangle dimensions outside the signed small-int range (−2³⁰ through 2³⁰−1) raise
`OverflowError` before crossing the JavaScript bridge.

| Call | Behaviour |
|---|---|
| `color(r, g, b)`, `color(c)` | Returns the RGB tuple read back from RGB565. The one-argument form accepts an RGB tuple/list, a named colour, a six-digit `#rrggbb` string or a grey-level string in [0, 1]. |
| RGB channels | Accept integers and floats. Epsilon passes each channel through a `uint8_t` parameter without clamping. The page truncates finite values toward zero and retains the low eight bits. C++ leaves out-of-range floating-point conversion target-dependent. |
| Colour errors | Bad colour strings and grey levels outside [0, 1] raise `ValueError`. Bad argument counts, component types and tuple/list lengths raise `TypeError`. |
| `set_pixel(x, y, c)`, `get_pixel(x, y)` | Offscreen writes do nothing and offscreen reads return black. Readout replicates the high bits: `(v5 << 3) \| (v5 >> 2)` for red and blue, `(v6 << 2) \| (v6 >> 4)` for green. White reads (255, 255, 255) and sand (255, 220, 100) reads (255, 223, 99). |
| `fill_rect(x, y, w, h, c)` | Clips to the screen. Negative extents draw left or up. |
| `draw_string(text, x, y[, ink[, paper]])` | Draws 10 × 18 px cells, defaulting to black on white. A line feed advances one cell height and returns to the display origin at x = 0. A carriage return is ignored. A tab advances four cells. Text clips at the right edge, and missing glyphs draw as `?`. |
| `ion.keydown(k)` | Reads the shared key state using the constants in the frozen contract. BACK interrupts execution. |
| `time.sleep(s)` | Negative and NaN durations return immediately. Positive durations truncate to milliseconds and cap at 2,147,483,647 ms, including positive infinity. BACK and Stop can interrupt the wait. |

Named colours use Epsilon's `Color::Parse` palette before RGB565 conversion.

| Names | RGB24 | Names | RGB24 |
|---|---:|---|---:|
| red, r | FF0000 | blue, b | 0000FF |
| green, g | 50C102 | yellow, y | FFFF00 |
| black, k | 000000 | white, w | FFFFFF |
| gray, grey | A7A7A7 | brown | 8D7350 |
| pink | FF99AA | orange | FE871F |
| purple | 6E2D79 | cyan | 00FFFF |
| magenta | FF0588 | | |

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
4. hashes the framebuffer (SHA-256) and compares it with `content/golden.json`.
An assertion failure prints the lesson id, check line, assertion and message. With `--update`,
the runner writes the complete set of computed frames even if an assertion fails. It exits
nonzero on any failure. A load, execution or unexpected check error prevents an update.

## 2. Site (`src/ui/`, `index.html`)

Vite, TypeScript and authored CSS (`src/ui/styles/`). Hash routes work on static hosting.
They include `#/`, `#parcours`, `#/lecon/<id>`, `#/bac-a-sable` and `#/sur-ta-calculatrice`.
`index.html` configures `./coi-serviceworker.js` before loading it. On a first visit the
site can reload once after activation. If isolation is unavailable, the editor, course,
file export and drawing tools remain usable with a French explanation on the calculator.

The Vite plugin in `src/content/vite-plugin.ts` parses the Markdown lessons at build time
and rejects malformed source. `virtual:catalog` supplies the home screen and playable examples.
Opening a lesson loads `virtual:lessons` with pre-rendered HTML, predictions, starter, solution
and check. The sandbox and lessons load CodeMirror on demand. A late import cannot mount a
workspace after navigation. Python examples use the highlighted code's plain text, including
indentation. Folding a long example leaves the full program available to « Essayer ».

### Screens

- **Accueil** lets a pupil play any of the three games before opening the matching project.
  Run the complete worked example from the lesson in the existing worker. Playing does not
  reveal the défi solution, change progress or write to the editor. Wait for a deliberate
  action before starting a game. The primary course action opens the last unfinished lesson,
  falls back to the next unfinished one, then offers the sandbox after all 14 successes.
  The map keeps every lesson accessible, including completed lessons. On short landscape
  screens the keypad flanks the display. The arcade holds quick taps for at least 75 ms
  to cover the slowest game loop. The editor keeps raw press and release timing.
- **Leçon** uses one-based labels for the 14 stable, zero-based lesson IDs. On large screens
  the instructions, editor and calculator stay side by side. On small screens lead with the
  lesson and give direct access to instructions, code, screen and défi. Each lesson offers a
  short prediction with explanatory feedback, independent of the défi. The défi provides a
  hint, « Vérifier » for drawings or « J’ai réussi » for self-assessment, a solution behind
  confirmation and a direct onward link on success. A drawing assertion can end with
  a Python coordinate pair on its own line. A valid pair adds a button to magnify
  that pixel on the pupil's checked drawing. Editing or running a different program
  clears the old target. « Essayer le modèle » plays the
  solution on the screen without loading it into the editor or awarding progress.
- **Bac à sable** offers a free editor and calculator with optional examples including the
  lighthouse (`src/ui/demo.py`). A local UTF-8 `.py` file up to 1 MB opens as a trial.
  Running it requires a separate action. The 8 × 8 drawing grid uses digits 0 through 7
  for eight RGB565 colours, with 0 for blank space. A drag is one undo step. Playing
  creates editable Python using the same functions taught in the course. If the editor
  contains a different eight-row `dessin` in the same format, an optional import brings
  just the digits back to the grid in one undoable step. Playing from the grid always
  builds a fresh program from the palette and rows.
- **Sur ta calculatrice** uses `content/pages/sur-ta-calculatrice.md`. Opening it from
  a lesson or sandbox brings along only the open editor text for preview, copy and download.
  A fresh visit displays the guide alone. The site has no account, upload or USB API.

### Workspace (editor + calculator), shared by lesson and sandbox

- CodeMirror 6, Python language, 4-space indent, line numbers, French aria labels.
  Touch and narrow screens offer indent, outdent, undo and redo above the editor.
  Toolbar: Exécuter (Ctrl/Cmd+Entrée) · Arrêter · Recommencer le code (confirm) · Télécharger le .py
  · Copier. The pupil's code autosaves per lesson to localStorage (`pdp:code:<id>`); progress in
  `pdp:progress` (`{ [id]: "en-cours" | "reussie" }`), resume in `pdp:last-lesson`.
  Trials use `pdp:trial:<id>`. The original survives reloads until the pupil explicitly
  keeps the trial. `pdp:drawing` records 64 digits. If storage is blocked, the editor
  warns the pupil to download the file and keeps drafts in memory for this page.
  With `?mode=classe`, the same keys use sessionStorage exclusively. The home page
  opens a separate tab with no opener so a new pupil starts with blank progress. Do
  not read personal drafts if sessionStorage is blocked. A class banner reminds the
  pupil to export the script. Browser tab restoration can also restore session storage.
- Calculator: an **original** device frame (never a copy of the NumWorks body or logo): rounded
  shell, dark bezel, the 320×222 canvas scaled by an integer factor where room allows
  (`image-rendering: pixelated`), and an on-screen pad: D-pad + OK + EXE + BACK (pointer events,
  hold = key down). The canvas is focusable (`tabindex=0`); only when it has focus do keys go to
  the program: arrows → arrow keys, Entrée → EXE and OK, Espace → OK, Échap/Retour arrière → BACK /
  BACKSPACE. Running a program focuses the screen. Blur → `releaseAllKeys()`.
- **Coordinate loupe.** Hover or hold on the screen to magnify 11 × 11 device pixels.
  The readout shows `x 160 · y 111` and `(r, g, b)`. Select those coordinates to aim at
  an exact pixel. With the program stopped, arrows move one pixel and Home recentres.
  The optional ruler sits above the canvas. Python, the loupe and checks all read the
  original framebuffer. The first lesson starts with the ruler on.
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

| id | title | kind | idea |
|---|---|---|---|
| 00-bienvenue | Ton premier pixel | dessin | screen 320×222, (x, y), y goes down, set_pixel, color, a line |
| 01-rectangles | Une maison en rectangles | dessin | fill_rect, RGB mixing, a flag or a house |
| 02-texte | Une enseigne pour l’atelier | dessin | draw_string, colours, background, str() + concatenation for numbers |
| 03-boucles | Un damier sans dessiner chaque case | dessin | nested for, grid, gradient, checkerboard |
| 04-animer | Un carré traverse l’écran | interactif | erase–redraw, sleep, a square crossing the screen |
| 05-touches | Un écran qui répond aux touches | interactif | while True, ion.keydown, show which key is held |
| 06-deplacer | Pilote ton personnage | interactif | x/y + speed, arrow keys, screen edges, no trail |
| 07-chute | Une pluie de carrés | interactif | lists of positions, random.randint, respawn at top |
| 08-collisions | Le passage qui détecte ton carré | interactif | AABB test as a function, react to a hit |
| 09-score | Des points, des vies et une revanche | interactif | state variables, draw_string score, game-over screen, replay with OK |
| 10-cadence | Une vitesse réglée par l’horloge | interactif | monotonic, fixed timestep, why the calculator is slower than the browser |
| 11-cueillette | Projet : La cueillette | projet | catch falling fruit in a basket, rotten ones cost a life |
| 12-serpentin | Projet : Serpentin | projet | a growing snake on a grid (genre), food, self-collision |
| 13-rebonds | Projet : Rebonds | projet | paddle, ball, wall of bricks (genre), levels |

Lesson 00 is the voice and format exemplar.
