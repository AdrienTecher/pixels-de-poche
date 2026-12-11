import { SCREEN_HEIGHT, SCREEN_WIDTH } from "../runtime/index.ts";
import { element } from "./dom.ts";
import { strings } from "./strings.ts";

const pixelsAcross = 11;
const cellSize = 12;
const radius = (pixelsAcross - 1) / 2;

export function createLoupe(screen: HTMLCanvasElement, bezel: HTMLElement, frame: ImageData) {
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
  readout.setAttribute("aria-live", "polite");
  const swatch = element("span", "swatch");
  swatch.setAttribute("aria-hidden", "true");
  const readoutPosition = element("span");
  const readoutColor = element("span");
  readout.append(swatch, readoutPosition, readoutColor);

  let x = SCREEN_WIDTH / 2;
  let y = SCREEN_HEIGHT / 2;
  let touch: number | undefined;
  let hold: number | undefined;

  function rgbAt(column: number, row: number): [number, number, number] {
    const index = (row * SCREEN_WIDTH + column) * 4;
    return [frame.data[index] ?? 0, frame.data[index + 1] ?? 0, frame.data[index + 2] ?? 0];
  }

  function refresh() {
    const rgb = rgbAt(x, y);
    const coordinates = strings.coordinates(x, y);
    const channels = strings.rgb(...rgb);
    if (readoutPosition.textContent !== coordinates) readoutPosition.textContent = coordinates;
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

  function point(event: PointerEvent) {
    const bounds = screen.getBoundingClientRect();
    x = Math.max(0, Math.min(SCREEN_WIDTH - 1, Math.floor((event.clientX - bounds.left) * SCREEN_WIDTH / bounds.width)));
    y = Math.max(0, Math.min(SCREEN_HEIGHT - 1, Math.floor((event.clientY - bounds.top) * SCREEN_HEIGHT / bounds.height)));
    panel.classList.toggle("loupe-left", x >= SCREEN_WIDTH / 2);
    panel.classList.toggle("loupe-top", y >= SCREEN_HEIGHT / 2);
    refresh();
  }

  function hide() {
    clearTimeout(hold);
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
  screen.addEventListener("pointerup", (event) => {
    if (event.pointerType === "touch") hide();
  });
  screen.addEventListener("contextmenu", (event) => event.preventDefault());

  bezel.append(panel);
  refresh();
  return {
    readout,
    refresh,
    move(dx: number, dy: number) {
      x = Math.max(0, Math.min(SCREEN_WIDTH - 1, x + dx));
      y = Math.max(0, Math.min(SCREEN_HEIGHT - 1, y + dy));
      refresh();
    },
    dispose: hide,
  };
}
