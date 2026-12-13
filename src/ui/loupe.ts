import { SCREEN_HEIGHT, SCREEN_WIDTH } from "../runtime/index.ts";
import { button, element } from "./dom.ts";
import { strings } from "./strings.ts";

const pixelsAcross = 11;
const cellSize = 12;
const radius = (pixelsAcross - 1) / 2;

export function createLoupe(screen: HTMLCanvasElement, bezel: HTMLElement, frame: ImageData, showGrid: boolean) {
  // Keep the ruler off the framebuffer so the loupe and Python see the same pixels.
  const grid = element("div", "coordinate-grid");
  grid.setAttribute("aria-hidden", "true");
  grid.innerHTML = `<svg viewBox="0 0 320 222">
    <defs><pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
      <path d="M20 0H0V20" fill="none" stroke="#c6ccff" stroke-width="1"/>
    </pattern></defs>
    <rect width="320" height="222" fill="url(#grid)"/>
    <path d="M5 8H310m-6-4 6 4-6 4M8 5V213m-4-6 4 6 4-6" fill="none" stroke="currentColor" stroke-width="1.5"/>
    <text x="15" y="24">(0, 0)</text>
    <text x="306" y="24" text-anchor="end">x 319</text>
    <text x="15" y="211">y 221</text>
    <g>
      <path d="M-320 0H-7M7 0H320M0-222V-7M0 7V222" stroke="currentColor" stroke-dasharray="3 4"/>
      <rect x="-5" y="-5" width="10" height="10" fill="none" stroke="currentColor" stroke-width="1.5"/>
    </g>
  </svg>`;
  const cursor = grid.querySelector("g");
  grid.hidden = !showGrid;
  const toggle = button(strings.grid, () => {
    grid.hidden = !grid.hidden;
    toggle.setAttribute("aria-pressed", String(!grid.hidden));
  }, "grid-toggle");
  toggle.setAttribute("aria-pressed", String(showGrid));
  toggle.setAttribute("aria-label", strings.gridLabel);
  toggle.title = strings.dimensions;
  const panel = element("div", "loupe");
  panel.hidden = true;
  panel.setAttribute("aria-hidden", "true");
  const zoom = element("canvas");
  zoom.width = zoom.height = pixelsAcross * cellSize;
  const context = zoom.getContext("2d");
  const position = element("span");
  const color = element("span");
  const caption = element("div", "loupe-caption");
  caption.append(position, color);
  panel.append(zoom, caption);

  const readout = element("div", "screen-readout");
  const spoken = element("span", "visually-hidden");
  spoken.setAttribute("aria-live", "polite");
  spoken.setAttribute("aria-atomic", "true");
  const swatch = element("span", "swatch");
  swatch.setAttribute("aria-hidden", "true");
  const readoutPosition = button("", () => {
    showPicker(picker.hasAttribute("hidden"));
  }, "choose-pixel");
  readoutPosition.title = strings.choosePixel;
  readoutPosition.setAttribute("aria-expanded", "false");
  readoutPosition.setAttribute("aria-controls", "pixel-picker");
  const readoutColor = element("span");
  readout.append(spoken, swatch, readoutPosition, readoutColor);

  let x = SCREEN_WIDTH / 2;
  let y = SCREEN_HEIGHT / 2;
  let touch: number | undefined;
  let hold: number | undefined;
  let announcement: number | undefined;

  const picker = element("form", "pixel-picker");
  picker.id = "pixel-picker";
  picker.hidden = true;
  picker.noValidate = true;
  picker.setAttribute("aria-label", strings.choosePixel);
  function field(axis: string, limit: number) {
    const label = element("label", "", axis);
    const input = element("input");
    input.type = "number";
    input.inputMode = "numeric";
    input.min = "0";
    input.max = String(limit - 1);
    input.required = true;
    label.append(input);
    picker.append(label);
    return input;
  }
  const column = field("x", SCREEN_WIDTH);
  const row = field("y", SCREEN_HEIGHT);
  const aim = element("button", "button button-small button-primary", strings.aim);
  aim.type = "submit";
  const close = button("×", () => showPicker(false), "button button-small");
  close.setAttribute("aria-label", strings.close);
  const error = element("p", "coordinate-error");
  error.setAttribute("role", "status");
  error.id = "coordinate-error";
  picker.append(aim, close, error);

  function clearError() {
    error.textContent = "";
    for (const input of [column, row]) {
      input.removeAttribute("aria-invalid");
      input.removeAttribute("aria-describedby");
    }
  }
  picker.addEventListener("input", clearError);

  function showPicker(visible: boolean) {
    picker.hidden = !visible;
    readoutPosition.setAttribute("aria-expanded", String(visible));
    clearError();
    if (visible) {
      column.value = String(x);
      row.value = String(y);
      column.focus();
      column.select();
    } else readoutPosition.focus({ preventScroll: true });
  }
  picker.addEventListener("keydown", (event) => {
    if (event.key === "Escape") showPicker(false);
  });
  picker.addEventListener("submit", (event) => {
    event.preventDefault();
    const invalid = [column, row].find((input) => !input.validity.valid);
    if (invalid) {
      error.textContent = strings.invalidPixel;
      invalid.setAttribute("aria-invalid", "true");
      invalid.setAttribute("aria-describedby", error.id);
      invalid.focus();
      return;
    }
    inspectPixel(column.valueAsNumber, row.valueAsNumber);
  });

  function inspectPixel(targetX: number, targetY: number) {
    x = targetX;
    y = targetY;
    if (!picker.hidden) showPicker(false);
    screen.focus({ preventScroll: true });
    screen.scrollIntoView({ block: "nearest" });
    panel.hidden = false;
    inspect();
  }

  function rgbAt(column: number, row: number): [number, number, number] {
    const index = (row * SCREEN_WIDTH + column) * 4;
    return [frame.data[index] ?? 0, frame.data[index + 1] ?? 0, frame.data[index + 2] ?? 0];
  }

  function refresh() {
    const rgb = rgbAt(x, y);
    const coordinates = strings.coordinates(x, y);
    const channels = strings.rgb(...rgb);
    if (readoutPosition.textContent !== coordinates) {
      readoutPosition.textContent = coordinates;
      readoutPosition.setAttribute("aria-label", `${coordinates} · ${strings.choosePixel}`);
      cursor?.setAttribute("transform", `translate(${x + 0.5} ${y + 0.5})`);
      panel.classList.toggle("loupe-left", x >= SCREEN_WIDTH / 2);
      panel.classList.toggle("loupe-top", y >= SCREEN_HEIGHT / 2);
    }
    if (readoutColor.textContent !== channels) {
      readoutColor.textContent = channels;
      swatch.style.backgroundColor = `rgb${channels}`;
    }
    if (!context || panel.hidden) return;
    position.textContent = coordinates;
    color.textContent = channels;
    for (let row = 0; row < pixelsAcross; row += 1) {
      for (let column = 0; column < pixelsAcross; column += 1) {
        const sampleX = x + column - radius;
        const sampleY = y + row - radius;
        const onScreen = sampleX >= 0 && sampleX < SCREEN_WIDTH && sampleY >= 0 && sampleY < SCREEN_HEIGHT;
        context.fillStyle = onScreen ? `rgb${strings.rgb(...rgbAt(sampleX, sampleY))}` : "#EBE4D4";
        context.fillRect(column * cellSize, row * cellSize, cellSize, cellSize);
      }
    }
    context.strokeStyle = getComputedStyle(panel).getPropertyValue("--cobalt").trim();
    context.lineWidth = 2;
    context.strokeRect(radius * cellSize + 1, radius * cellSize + 1, cellSize - 2, cellSize - 2);
  }

  // Read the selected pixel once when the pupil stops moving. A running
  // animation can change the colour every frame without moving the loupe.
  function inspect() {
    refresh();
    clearTimeout(announcement);
    announcement = window.setTimeout(() => {
      spoken.textContent = `${strings.coordinates(x, y)} · ${strings.rgb(...rgbAt(x, y))}`;
    }, 160);
  }

  function point(event: PointerEvent) {
    const bounds = screen.getBoundingClientRect();
    x = Math.max(0, Math.min(SCREEN_WIDTH - 1, Math.floor((event.clientX - bounds.left) * SCREEN_WIDTH / bounds.width)));
    y = Math.max(0, Math.min(SCREEN_HEIGHT - 1, Math.floor((event.clientY - bounds.top) * SCREEN_HEIGHT / bounds.height)));
    inspect();
  }

  function hide() {
    clearTimeout(hold);
    clearTimeout(announcement);
    touch = undefined;
    panel.hidden = true;
  }

  screen.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch") {
      if (touch === event.pointerId) point(event);
      return;
    }
    panel.hidden = false;
    point(event);
  });
  screen.addEventListener("pointerenter", (event) => {
    if (event.pointerType === "touch") return;
    panel.hidden = false;
    point(event);
  });
  screen.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "touch" || !event.isPrimary) return;
    touch = event.pointerId;
    point(event);
    hold = window.setTimeout(() => {
      panel.hidden = false;
      refresh();
    }, 400);
  });
  screen.addEventListener("pointerleave", hide);
  screen.addEventListener("pointercancel", hide);
  screen.addEventListener("blur", hide);
  screen.addEventListener("pointerup", (event) => {
    if (event.pointerType === "touch") hide();
  });
  screen.addEventListener("contextmenu", (event) => event.preventDefault());

  bezel.append(grid, panel);
  refresh();
  return {
    readout,
    toggle,
    picker,
    refresh,
    inspectPixel,
    hide,
    center() {
      x = SCREEN_WIDTH / 2;
      y = SCREEN_HEIGHT / 2;
      panel.hidden = false;
      inspect();
    },
    move(dx: number, dy: number) {
      panel.hidden = false;
      x = Math.max(0, Math.min(SCREEN_WIDTH - 1, x + dx));
      y = Math.max(0, Math.min(SCREEN_HEIGHT - 1, y + dy));
      inspect();
    },
    dispose: hide,
  };
}
