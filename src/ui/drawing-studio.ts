import { button, element } from "./dom.ts";
import { blank, drawingCode, drawingFromCode, mascot, paintLine, palette } from "./drawing.ts";
import { savedDrawing, saveDrawing, unsavedDrawing } from "./progress.ts";
import { strings } from "./strings.ts";
import type { createWorkspace } from "./workspace.ts";

type StudioTarget = Pick<ReturnType<typeof createWorkspace>, "code" | "stop" | "tryDrawing" | "run">;
const swatches = palette.map((rgb) => `rgb(${rgb.join(",")})`);

function thumbnail() {
  const icon = element("canvas", "drawing-thumbnail");
  icon.width = icon.height = 8;
  icon.setAttribute("aria-hidden", "true");
  const ctx = icon.getContext("2d");
  function paint(pattern: string) {
    if (!ctx) return;
    ctx.clearRect(0, 0, 8, 8);
    Array.from(pattern).forEach((digit, i) => {
      if (digit === "0") return;
      ctx.fillStyle = swatches[Number(digit)]!;
      ctx.fillRect(i % 8, Math.floor(i / 8), 1, 1);
    });
  }
  return { icon, paint };
}

export function createDrawingStudio(workspace: StudioTarget) {
  let pattern = savedDrawing();
  let active = 0;
  let ink = 6;
  let stroke: { pointer: number; before: string; from: number; ink: number } | undefined;
  const history: string[] = [];
  const dialog = element("dialog", "drawing-studio");
  const preview = thumbnail();
  const fromCode = thumbnail();
  let imported: string | undefined;
  const open = button(strings.draw, () => {
    workspace.stop();
    imported = drawingFromCode(workspace.code);
    load.hidden = imported === undefined || imported === pattern;
    if (imported) fromCode.paint(imported);
    load.setAttribute("aria-disabled", "false");
    dialog.showModal();
    dialog.scrollTop = 0;
  }, "button draw-button");
  open.setAttribute("aria-haspopup", "dialog");
  open.prepend(preview.icon);
  const title = element("h2", "", strings.drawing);
  title.id = "drawing-title";
  dialog.setAttribute("aria-labelledby", title.id);
  const close = button("×", () => dialog.close(), "button close-studio");
  close.setAttribute("aria-label", strings.close);
  const header = element("div", "studio-header");
  header.append(title, close);

  const grid = element("div", "drawing-grid");
  grid.setAttribute("role", "grid");
  grid.setAttribute("aria-label", strings.drawingGrid);
  const help = element("p", "drawing-keys", strings.drawingKeys);
  help.id = "drawing-keys";
  grid.setAttribute("aria-describedby", help.id);
  const cells: HTMLButtonElement[] = [];
  const currentRow = element("code", "drawing-row");
  const paletteBar = element("div", "palette");
  paletteBar.setAttribute("role", "group");
  paletteBar.setAttribute("aria-label", strings.palette);
  const selected = element("span", "current-ink");
  const choices = swatches.map((rgb, i) => {
    const choice = button(String(i), () => choose(i), "ink");
    choice.setAttribute("aria-label", `${i} · ${strings.colors[i]}`);
    choice.title = strings.colors[i]!;
    choice.style.backgroundColor = rgb;
    paletteBar.append(choice);
    return choice;
  });

  function choose(i: number) {
    ink = i;
    choices.forEach((choice, index) => choice.setAttribute("aria-pressed", String(i === index)));
    selected.textContent = `${ink} · ${strings.colors[ink]}`;
  }
  choose(ink);

  const undo = button(strings.drawingUndo, undoLast, "button button-small");
  const clear = button(strings.drawingClear, () => replace(blank), "button button-small");
  const model = button(strings.drawingRestore, () => replace(mascot), "button button-small");
  const actions = element("div", "drawing-actions");
  actions.append(undo, clear, model);
  const load = button(strings.loadDrawing, () => {
    if (imported !== undefined) replace(imported);
  }, "button button-small load-drawing");
  load.prepend(fromCode.icon);
  const warning = element("p", "storage-warning");
  warning.setAttribute("role", "status");
  if (unsavedDrawing()) warning.textContent = strings.unsavedDrawing;
  const empty = element("p", "empty-drawing", strings.emptyDrawing);
  const play = button(strings.drawingTry, () => {
    if (pattern === blank || !workspace.tryDrawing(drawingCode(pattern))) return;
    dialog.close();
    workspace.run();
  }, "button button-primary try-drawing");

  function showRow() {
    const row = Math.floor(active / 8);
    const digits = pattern.slice(row * 8, row * 8 + 8);
    const x = active % 8;
    currentRow.replaceChildren(
      `dessin[${row}] = "${digits.slice(0, x)}`,
      element("mark", "", digits[x]), digits.slice(x + 1), '"',
    );
  }

  function render(previous = "") {
    cells.forEach((cell, i) => {
      if (pattern[i] === previous[i]) return;
      const index = Number(pattern[i]);
      const name = index === 0 ? strings.emptyCell : strings.colors[index];
      cell.style.backgroundColor = swatches[index]!;
      cell.setAttribute("aria-label", `${strings.coordinates(i % 8, Math.floor(i / 8))} · ${name}`);
    });
    showRow();
    preview.paint(pattern === blank ? mascot : pattern);
    undo.setAttribute("aria-disabled", String(!history.length));
    clear.setAttribute("aria-disabled", String(pattern === blank));
    load.setAttribute("aria-disabled", String(pattern === imported));
    empty.hidden = pattern !== blank;
    play.disabled = pattern === blank;
  }

  function persist() {
    warning.textContent = saveDrawing(pattern) ? "" : strings.unsavedDrawing;
  }

  function record(before: string) {
    if (pattern === before) return;
    history.push(before);
    if (history.length > 50) history.shift();
    undo.setAttribute("aria-disabled", "false");
    persist();
  }

  function replace(next: string) {
    if (stroke || next === pattern) return;
    const before = pattern;
    pattern = next;
    record(before);
    render(before);
  }

  function undoLast() {
    if (stroke) return;
    const previous = history.pop();
    if (!previous) return;
    const before = pattern;
    pattern = previous;
    persist();
    render(before);
  }

  function select(index: number) {
    cells[active]!.tabIndex = -1;
    active = index;
    const cell = cells[active]!;
    cell.tabIndex = 0;
    cell.focus({ preventScroll: true });
    showRow();
  }

  for (let y = 0; y < 8; y++) {
    const row = element("div", "drawing-line");
    row.setAttribute("role", "row");
    for (let x = 0; x < 8; x++) {
      const index = y * 8 + x;
      const wrapper = element("div");
      wrapper.setAttribute("role", "gridcell");
      const cell = element("button", "drawing-cell");
      cell.type = "button";
      cell.tabIndex = index === active ? 0 : -1;
      cell.addEventListener("click", (event) => {
        if (event.detail) return; // Pointer strokes have already painted on press.
        select(index);
        replace(paintLine(pattern, index, index, ink));
      });
      wrapper.append(cell);
      row.append(wrapper);
      cells.push(cell);
    }
    grid.append(row);
  }

  grid.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || stroke) return;
    const x = active % 8;
    const moves: Record<string, number> = {
      ArrowLeft: x ? active - 1 : active,
      ArrowRight: x === 7 ? active : active + 1,
      ArrowUp: active >= 8 ? active - 8 : active,
      ArrowDown: active < 56 ? active + 8 : active,
      Home: active - x, End: active - x + 7,
    };
    const next = moves[event.key];
    if (typeof next === "number") {
      event.preventDefault();
      select(next);
    } else if (/^[0-7]$/.test(event.key)) {
      event.preventDefault();
      choose(Number(event.key));
    }
  });

  dialog.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z" && !event.shiftKey) {
      event.preventDefault();
      undoLast();
    }
  });

  function indexAt(event: PointerEvent) {
    const bounds = grid.getBoundingClientRect();
    const x = Math.floor((event.clientX - bounds.left) * 8 / bounds.width);
    const y = Math.floor((event.clientY - bounds.top) * 8 / bounds.height);
    return x >= 0 && x < 8 && y >= 0 && y < 8 ? y * 8 + x : undefined;
  }

  function draw(index: number) {
    if (!stroke) return;
    const before = pattern;
    pattern = paintLine(pattern, stroke.from, index, stroke.ink);
    stroke.from = index;
    select(index);
    render(before);
  }

  function finish() {
    if (!stroke) return;
    record(stroke.before);
    stroke = undefined;
  }

  grid.addEventListener("pointerdown", (event) => {
    if (stroke || !event.isPrimary || event.button !== 0) return;
    const index = indexAt(event);
    if (index === undefined) return;
    event.preventDefault();
    stroke = { pointer: event.pointerId, before: pattern, from: index, ink };
    grid.setPointerCapture(event.pointerId);
    draw(index);
  });
  grid.addEventListener("pointermove", (event) => {
    if (stroke?.pointer !== event.pointerId) return;
    const index = indexAt(event);
    if (index !== undefined && index !== stroke.from) draw(index);
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
    grid.addEventListener(type, (event) => {
      if (stroke?.pointer !== event.pointerId) return;
      const index = indexAt(event);
      if (type === "pointerup" && index !== undefined && index !== stroke.from) draw(index);
      finish();
    });
  }
  dialog.addEventListener("close", finish);

  const art = element("div", "drawing-art");
  art.append(grid, currentRow);
  const tools = element("div", "drawing-tools");
  const paletteTitle = element("div", "palette-title");
  paletteTitle.append(element("strong", "", strings.palette), selected);
  tools.append(paletteTitle, paletteBar, actions, load, help, warning, empty, play);
  const body = element("div", "studio-body");
  body.append(art, tools);
  dialog.append(header, element("p", "drawing-intro", strings.drawingIntro), body);
  render();
  return { open, dialog, dispose: finish };
}
