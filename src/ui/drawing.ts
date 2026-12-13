// The swatches match the colours read back from the calculator's RGB565 screen.
export const palette = [
  [255, 255, 255], [33, 32, 74], [49, 69, 214], [123, 219, 255],
  [49, 211, 148], [255, 207, 74], [255, 101, 74], [173, 150, 255],
] as const;
export const blank = "0".repeat(64);
export const mascot = [
  "00055000",
  "00011000",
  "01222210",
  "12333321",
  "13133131",
  "13311331",
  "01222210",
  "01000010",
].join("");

export function isDrawing(pattern: unknown): pattern is string {
  return typeof pattern === "string" && /^[0-7]{64}$/.test(pattern);
}

// Only read the literal rows emitted by this studio. A reopened Python file
// may contain arbitrary text. No expression or other code travels to the grid.
export function drawingFromCode(source: string): string | undefined {
  const start = /^dessin[ \t]*=[ \t]*\[[ \t]*\n/gm;
  const match = start.exec(source);
  if (!match) return;
  const offset = start.lastIndex;
  if (start.test(source)) return;
  const lines = source.slice(offset).split("\n", 10);
  if (lines[8]?.trim() !== "]") return;
  let pattern = "";
  for (let i = 0; i < 8; i++) {
    const row = /^(["'])([0-7]{8})\1(,?)$/.exec(lines[i]!.trim());
    if (!row || (i < 7 && !row[3])) return;
    pattern += row[2];
  }
  return pattern;
}

// Connect consecutive pointer samples, including when a quick swipe skips cells.
export function paintLine(pattern: string, from: number, to: number, ink: number) {
  const x = from % 8;
  const y = Math.floor(from / 8);
  const dx = to % 8 - x;
  const dy = Math.floor(to / 8) - y;
  const steps = Math.max(1, Math.abs(dx), Math.abs(dy));
  const result = Array.from(pattern);
  for (let i = 0; i <= steps; i++) {
    const column = Math.round(x + i * dx / steps);
    const row = Math.round(y + i * dy / steps);
    result[row * 8 + column] = String(ink);
  }
  return result.join("");
}

/** Emit plain Python so the drawing stays editable and can travel with the pupil. */
export function drawingCode(pattern: string) {
  if (!isDrawing(pattern)) throw new Error("Expected 64 palette indices");
  return `from kandinsky import color, fill_rect
from ion import *
from time import sleep

# Un chiffre par case, une ligne par rangée.
dessin = [
${pattern.match(/.{8}/g)!.map((row) => `    "${row}",`).join("\n")}
]

couleurs = [
${palette.map((rgb, i) => `    color(${rgb.join(", ")}),  # ${i}`).join("\n")}
]

# Essaie une taille de 6 ou un pas de 5.
taille = 4
pas = 3
cote = 8 * taille

def dessine(x, y):
    for ligne in range(8):
        for colonne in range(8):
            n = int(dessin[ligne][colonne])
            if n != 0:
                u = x + colonne * taille
                v = y + ligne * taille
                fill_rect(u, v, taille, taille, couleurs[n])

x = (320 - cote) // 2
y = (222 - cote) // 2
fill_rect(0, 0, 320, 222, couleurs[0])
dessine(x, y)

while True:
    nx, ny = x, y
    if keydown(KEY_LEFT):
        nx = max(0, x - pas)
    elif keydown(KEY_RIGHT):
        nx = min(320 - cote, x + pas)
    if keydown(KEY_UP):
        ny = max(0, y - pas)
    elif keydown(KEY_DOWN):
        ny = min(222 - cote, y + pas)
    if nx != x or ny != y:
        fill_rect(x, y, cote, cote, couleurs[0])
        x, y = nx, ny
        dessine(x, y)
    sleep(0.04)
`;
}
