import {
  KEYS, SCREEN_HEIGHT, SCREEN_WIDTH,
  type KeyCode, type Result, type Runtime, type RuntimeUnavailable,
} from "../runtime/index.ts";
import { button, element } from "./dom.ts";
import { createLoupe } from "./loupe.ts";
import { strings } from "./strings.ts";

const keyboardKeys = new Map<string, readonly KeyCode[]>([
  ["ArrowLeft", [KEYS.KEY_LEFT]], ["ArrowUp", [KEYS.KEY_UP]],
  ["ArrowDown", [KEYS.KEY_DOWN]], ["ArrowRight", [KEYS.KEY_RIGHT]],
  ["Enter", [KEYS.KEY_EXE, KEYS.KEY_OK]], [" ", [KEYS.KEY_OK]],
  ["Escape", [KEYS.KEY_BACK]], ["Backspace", [KEYS.KEY_BACKSPACE]],
]);
const directions = new Map<string, [number, number]>([
  ["ArrowLeft", [-1, 0]], ["ArrowUp", [0, -1]], ["ArrowDown", [0, 1]], ["ArrowRight", [1, 0]],
]);

export function createCalculator(result: Result<Runtime, RuntimeUnavailable>, { playing = false, grid = false } = {}) {
  const runtime = result.ok ? result.value : undefined;
  const node = element("section", "calculator");
  node.setAttribute("aria-label", strings.screen);
  const bezel = element("div", "bezel");
  const screen = element("canvas", "screen");
  screen.width = SCREEN_WIDTH;
  screen.height = SCREEN_HEIGHT;
  screen.tabIndex = 0;
  screen.setAttribute("aria-label", strings.screen);
  const instructions = element("p", "key-legend", playing ? strings.gameKeys : strings.screenKeys.join(" "));
  instructions.id = "screen-keys";
  screen.setAttribute("aria-describedby", instructions.id);
  bezel.append(screen);
  node.append(bezel);

  const context = screen.getContext("2d");
  const frame = new ImageData(SCREEN_WIDTH, SCREEN_HEIGHT);
  frame.data.fill(255);
  context?.putImageData(frame, 0, 0);
  const loupe = playing ? undefined : createLoupe(screen, bezel, frame, grid && result.ok);
  const starting = playing ? element("div", "game-starting", strings.startingGame) : undefined;
  if (starting) {
    starting.hidden = true;
    starting.setAttribute("role", "status");
    bezel.append(starting);
  }
  const scan = element("span", "screen-scan");
  scan.setAttribute("aria-hidden", "true");
  bezel.append(scan);
  if (!result.ok) {
    const notice = element("div", "screen-notice");
    const preparing = result.error === "not-isolated" && document.documentElement.dataset.isolationReload === "pending";
    const reason = preparing ? "preparing" : result.error;
    const [title, hint] = strings.unavailable[reason];
    notice.id = "screen-unavailable";
    notice.append(element("strong", "", title), element("span", "", hint));
    if (result.error === "not-isolated") {
      notice.append(button(strings.reloadPage, () => location.reload(), "button button-small"));
    }
    screen.setAttribute("aria-describedby", `${instructions.id} ${notice.id}`);
    bezel.append(notice);
  }

  let raf = 0;
  let generation: number | undefined;
  let firstGeneration: number | undefined;
  function paint() {
    if (!runtime) return;
    const updated = runtime.readFrame();
    if (starting && !starting.hidden && (!runtime.running || updated.generation !== firstGeneration)) {
      starting.hidden = true;
    }
    if (generation !== updated.generation) {
      generation = updated.generation;
      frame.data.set(updated.pixels);
      context?.putImageData(frame, 0, 0);
      loupe?.refresh();
    }
    // One last paint after exit catches even a one-instruction program.
    raf = runtime.running ? requestAnimationFrame(paint) : 0;
  }

  if (loupe) {
    const footer = element("div", "screen-footer");
    footer.append(loupe.readout, loupe.toggle);
    node.append(footer, loupe.picker);
  }

  const pad = element("div", "keypad");
  pad.setAttribute("role", "group");
  pad.setAttribute("aria-label", strings.pad);
  const arrows = element("div", "d-pad");
  const actionKeys = element("div", "action-keys");
  pad.append(arrows, actionKeys);
  node.append(pad, instructions);

  const held = new Map<string, readonly KeyCode[]>();
  const since = new Map<string, number>();
  const pads = new Map<KeyCode, HTMLButtonElement>();
  const pulses = new Map<KeyCode, number>();
  const listeners = new AbortController();
  const options = { signal: listeners.signal };

  function updateKey(key: KeyCode) {
    const down = Array.from(held.values()).some((keys) => keys.includes(key));
    runtime?.setKey(key, down);
    pads.get(key)?.classList.toggle("held", down);
  }

  function press(source: string, keys: readonly KeyCode[]) {
    if (held.has(source)) return;
    held.set(source, keys);
    if (playing && !source.startsWith("click:")) since.set(source, performance.now());
    keys.forEach(updateKey);
    if (!runtime?.running && !source.startsWith("keyboard:")) {
      for (const [arrow, delta] of directions) {
        if (keyboardKeys.get(arrow)?.some((key) => keys.includes(key))) loupe?.move(...delta);
      }
    }
  }

  function pulse(code: KeyCode, ms: number) {
    const source = `click:${code}`;
    press(source, [code]);
    clearTimeout(pulses.get(code));
    pulses.set(code, window.setTimeout(() => {
      pulses.delete(code);
      release(source);
    }, ms));
  }

  function release(source: string, tapped = false) {
    const keys = held.get(source);
    if (keys === undefined) return;
    // The slowest of the three games polls at 60 ms. Latch a quick tap for
    // one tick in the arcade only. Leaving a key or losing focus cancels it.
    const start = since.get(source);
    if (tapped && start !== undefined && runtime?.running) {
      const duration = 75 - (performance.now() - start);
      if (duration > 0) keys.forEach((code) => { if (code !== KEYS.KEY_BACK) pulse(code, duration); });
    }
    since.delete(source);
    held.delete(source);
    keys.forEach(updateKey);
  }

  function releaseAll() {
    held.clear();
    since.clear();
    for (const timeout of pulses.values()) clearTimeout(timeout);
    pulses.clear();
    for (const key of pads.values()) key.classList.remove("held");
    runtime?.releaseAllKeys();
  }

  function addKey(parent: HTMLElement, code: KeyCode, label: string, name: string, className: string) {
    const key = element("button", `pad-key ${className}`);
    key.append(element("span", "key-label", label));
    key.type = "button";
    key.setAttribute("aria-label", name);
    pads.set(code, key);
    const endPointer = (event: PointerEvent) => release(`pointer:${event.pointerId}`, event.type === "pointerup");
    key.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      screen.focus({ preventScroll: true });
      press(`pointer:${event.pointerId}`, [code]);
    });
    for (const type of ["pointerup", "pointercancel", "pointerleave", "lostpointercapture"] as const) {
      key.addEventListener(type, endPointer);
    }
    key.addEventListener("pointermove", (event) => {
      if (!key.hasPointerCapture(event.pointerId)) return;
      const rect = key.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right
        || event.clientY < rect.top || event.clientY > rect.bottom) endPointer(event);
    });
    const keySource = (event: KeyboardEvent) => `pad:${code}:${event.key}`;
    key.addEventListener("keydown", (event) => {
      if (event.key !== " " && event.key !== "Enter") return;
      event.preventDefault();
      press(keySource(event), [code]);
    });
    key.addEventListener("keyup", (event) => {
      if (event.key !== " " && event.key !== "Enter") return;
      event.preventDefault();
      release(keySource(event), true);
    });
    key.addEventListener("blur", () => {
      release(`pad:${code}: `);
      release(`pad:${code}:Enter`);
    });
    key.addEventListener("click", (event) => {
      if (event.detail !== 0) return;
      pulse(code, 120);
    });
    parent.append(key);
  }

  addKey(arrows, KEYS.KEY_UP, strings.arrows.up, strings.up, "key-up");
  addKey(arrows, KEYS.KEY_LEFT, strings.arrows.left, strings.left, "key-left");
  addKey(arrows, KEYS.KEY_DOWN, strings.arrows.down, strings.down, "key-down");
  addKey(arrows, KEYS.KEY_RIGHT, strings.arrows.right, strings.right, "key-right");
  addKey(actionKeys, KEYS.KEY_BACK, strings.stop, strings.backKey, "key-back");
  addKey(actionKeys, KEYS.KEY_OK, strings.ok, strings.ok, "key-ok");
  addKey(actionKeys, KEYS.KEY_EXE, strings.exe, strings.exe, "key-exe");

  screen.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (!runtime?.running && loupe && event.key === "Home") {
      event.preventDefault();
      loupe.center();
      return;
    }
    if (!runtime?.running && event.key === "Escape") loupe?.hide();
    const keys = keyboardKeys.get(event.key);
    if (keys === undefined) return;
    event.preventDefault();
    press(`keyboard:${event.key}`, keys);
    const direction = directions.get(event.key);
    if (!runtime?.running && direction) loupe?.move(...direction);
  });
  screen.addEventListener("keyup", (event) => {
    release(`keyboard:${event.key}`, true);
  });
  screen.addEventListener("blur", releaseAll);
  window.addEventListener("blur", releaseAll, options);
  document.addEventListener("visibilitychange", releaseAll, options);

  return {
    node,
    focus() { screen.focus({ preventScroll: true }); },
    revealControls() {
      if (document.activeElement !== screen) return;
      const picture = screen.getBoundingClientRect();
      // On short phones the console and tips can be taller than the viewport.
      // Keep the picture and keys together below the sticky navigation.
      if (picture.top < 48 || Math.max(picture.bottom, pad.getBoundingClientRect().bottom) > innerHeight) {
        screen.scrollIntoView({ block: "start" });
      }
    },
    centerLoupe() { loupe?.center(); },
    inspectPixel(x: number, y: number) { loupe?.inspectPixel(x, y); },
    clear() {
      frame.data.fill(255);
      context?.putImageData(frame, 0, 0);
      generation = runtime?.readFrame().generation;
      loupe?.refresh();
    },
    sweep() {
      if (!raf) raf = requestAnimationFrame(paint);
      if (starting && runtime) {
        firstGeneration = runtime.readFrame().generation;
        starting.hidden = !runtime.running;
      }
      loupe?.hide();
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      scan.getAnimations().forEach((animation) => animation.cancel());
      scan.animate([
        { transform: "translateY(0)", opacity: 0.8 },
        { transform: `translateY(${screen.clientHeight}px)`, opacity: 0 },
      ], 180);
    },
    dispose() {
      cancelAnimationFrame(raf);
      listeners.abort();
      loupe?.dispose();
      releaseAll();
    },
  };
}
