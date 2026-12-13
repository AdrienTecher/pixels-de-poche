// Original 256 × 144 cartridge artwork. Run pnpm covers to redraw the PNGs.
// Integer scanlines keep the silhouettes sharp even at pocket size.
import { writeFileSync } from "node:fs";
import { encodePng } from "./png.ts";

const width = 256;
const height = 144;
const pixels = new Uint8ClampedArray(width * height * 4);
let seed = 0;
const rand = (n: number) => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 8) % n;
type Point = [number, number];

function rect(x: number, y: number, w: number, h: number, c: number) {
  for (let py = Math.max(0, y); py < Math.min(y + h, height); py++) {
    for (let px = Math.max(0, x); px < Math.min(x + w, width); px++) {
      const i = (py * width + px) * 4;
      pixels.set([c >> 16, (c >> 8) & 255, c & 255, 255], i);
    }
  }
}

function oval(x: number, y: number, rx: number, ry: number, c: number) {
  for (let j = -ry; j <= ry; j++) {
    const dx = Math.round(rx * Math.sqrt(1 - (j / (ry + 0.3)) ** 2));
    rect(x - dx, y + j, dx * 2 + 1, 1, c);
  }
}

function stroke(points: Point[], size: number, c: number) {
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i - 1]!;
    const [u, v] = points[i]!;
    const steps = Math.max(Math.abs(x - u), Math.abs(y - v), 1);
    for (let s = 0; s <= steps; s++) {
      oval(Math.round(x + (u - x) * s / steps), Math.round(y + (v - y) * s / steps), size, size, c);
    }
  }
}

function banks(c: number, path: Point[], roughness = 3) {
  for (let i = 1; i < path.length; i++) {
    const [x, y] = path[i - 1]!;
    const [u, v] = path[i]!;
    for (let j = x; j < u; j++) {
      const top = Math.floor(y + (v - y) * (j - x) / (u - x)) + rand(roughness);
      rect(j, top, 1, height, c);
    }
  }
}

function gleam(x: number, y: number, r: number, c = 0xfffee4) {
  rect(x - r, y, 2 * r + 1, 1, c);
  rect(x, y - r - 1, 1, 2 * r + 3, c);
  if (r > 1) rect(x - 1, y - 1, 3, 3, c);
}

function cloud(x: number, y: number, w: number, c: number, shadow: number) {
  rect(x - 5, y, w + 14, 1, shadow);
  rect(x, y - 2, w, 2, c);
  for (let i = 0; i < w; i += 5) {
    const h = Math.round(Math.sin(Math.PI * i / w) * (3 + rand(8)));
    oval(x + i, y - 2, 4 + rand(6), h, c);
  }
  rect(x + 2, y + 1, w - 4, 10, shadow);
  // Thin tails on the underside of the cloud.
  for (let i = 0; i < 6; i++) rect(x + rand(w) - 7, y + rand(4), 5 + rand(12), 1, c);
}

function water(y: number, sun: number, base: number, shade: number, light: number, shine: number) {
  rect(0, y, width, height - y, base);
  for (let i = 0; i < 260; i++) {
    const row = y + rand(height - y);
    const x = rand(width);
    rect(x, row, 2 + rand(16), 1, rand(2) ? shade : light);
  }
  for (let i = 0; i < 70; i++) {
    const row = y + rand(height - y);
    const r = 9 + Math.floor((row - y) / 4);
    rect(sun + rand(2 * r) - r - 4, row, 2 + rand(11), 1, shine);
  }
  rect(0, y, width, 1, light);
}

function citrus(x: number, y: number, r: number) {
  oval(x, y, r + 1, r + 1, 0x503044);
  oval(x, y, r, r, 0xd54325);
  oval(x - 1, y - 1, r - 1, r - 1, 0xff7d1f);
  oval(x - 1, y - Math.floor(r / 2), r - 2, Math.floor(r / 2), 0xffb52b);
  const glint = Math.max(1, Math.floor(r / 4));
  rect(x - Math.ceil(r * 0.6), y - Math.floor(r / 2), glint + 1, glint + 1, 0xffffc1);
  rect(x - 1, y - Math.floor(r * 0.65), glint, 1, 0xffdc5d);
  rect(x - 1, y - r - 3, 2, 5, 0x573743);
  stroke([[x + 1, y - r], [x + r - 2, y - r - 3]], 2, 0x164948);
  stroke([[x + 1, y - r - 1], [x + r - 2, y - r - 4]], 1, 0x8dd149);
}

function lighthouse(x: number, y: number) {
  const edge = 0x34446a;
  for (let i = 0; i < 28; i++) {
    const r = 4 + Math.floor(i / 10);
    rect(x - r, y + i, r * 2 + 1, 1, edge);
    const red = i > 5 && i < 11 || i > 16 && i < 22;
    rect(x - r + 1, y + i, 2 * r - 1, 1, red ? 0xf45c49 : 0xfff4cd);
    rect(x - r + 1, y + i, 3, 1, red ? 0xb3384b : 0xb1bbca);
  }
  rect(x - 1, y + 12, 2, 3, edge);
  rect(x - 7, y - 2, 15, 2, edge);
  rect(x - 5, y - 9, 11, 7, edge);
  rect(x - 3, y - 8, 7, 5, 0xffc15d);
  rect(x - 2, y - 8, 2, 4, 0xffffce);
  rect(x, y - 16, 1, 7, edge);
  for (let i = 0; i < 4; i++) rect(x - 2 * i, y - 13 + i, 1 + 4 * i, 1, 0xac3943);
  rect(x - 7, y - 10, 15, 1, edge);
}

function grove(x: number, y: number, r: number, colors: readonly number[]) {
  // Clustered leaves, lit from above.
  oval(x, y, r, r, colors[0]!);
  for (let layer = 0; layer < colors.length; layer++) {
    for (let i = 0; i < 28; i++) {
      const a = rand(360) * Math.PI / 180;
      const d = rand(r);
      const px = x + Math.round(d * Math.cos(a));
      const py = y + Math.round(d * Math.sin(a) * 0.82) - 3 * layer;
      const size = 1 + rand(Math.max(2, 7 - layer * 2));
      oval(px, py, size + 1, size, colors[layer]!);
    }
  }
}

function harvest() {
  const leaves = [0x103f47, 0x147457, 0x36a956, 0xa2d84b];
  const meadow = [0x155346, 0x288749, 0x72b939, 0xc3de47];
  seed = 921;
  rect(0, 0, width, height, 0x5bc5f0);
  rect(0, 29, width, 60, 0x87ddf4);
  rect(0, 48, width, 40, 0xbbf0ed);
  oval(106, 48, 23, 23, 0xffeda4);
  oval(106, 48, 21, 21, 0xfff6ca);
  cloud(22, 38, 51, 0xfffcec, 0x87ddf4);
  cloud(157, 26, 48, 0xfffcec, 0x87ddf4);
  cloud(137, 52, 33, 0xfffcec, 0xbbf0ed);
  rect(89, 46, 23, 1, 0xfffef3);
  for (const [x, y] of [[85, 23], [95, 17], [126, 35]] as Point[]) {
    stroke([[x - 4, y - 2], [x, y], [x + 1, y - 2], [x + 3, y - 3]], 0, 0x326085);
  }
  banks(0x83cddd, [[0, 47], [90, 68], [120, 63], [145, 71], [183, 54], [210, 59], [256, 39]]);
  banks(0x5495bd, [[0, 56], [80, 85], [136, 76], [165, 69], [188, 70], [220, 57], [256, 50]]);
  water(75, 110, 0x28b7ce, 0x2d99ca, 0x73dad9, 0xfffbc3);
  lighthouse(67, 45);
  banks(0x426683, [[0, 40], [43, 62], [65, 69], [76, 69], [90, 81], [99, 83]], 2);
  banks(0x347e61, [[0, 53], [50, 67], [72, 69], [84, 76]], 2);
  for (let x = 56; x < 97; x += 3) {
    const top = 84 - Math.min(7, Math.floor((97 - x) / 2)) + rand(4);
    rect(x, top, 2 + rand(4), 85 - top, rand(2) ? 0x41678a : 0x6a8a99);
  }
  rect(36, 84, 64, 2, 0xb7f0d7);
  rect(39, 86, 62, 16, 0x2d99ca);
  for (let i = 0; i < 36; i++) rect(48 + rand(47), 86 + rand(12), rand(9), 1, rand(2) ? 0x73dad9 : 0x28b7ce);
  for (const [x, y] of [[122, 85], [99, 93], [162, 80], [87, 97]] as Point[]) gleam(x, y, 1);
  banks(0x247849, [[0, 85], [63, 101], [115, 115], [162, 107], [201, 88], [256, 65]]);
  banks(0x9aca40, [[0, 88], [70, 105], [119, 115], [180, 110], [256, 73]]);
  for (let i = 0; i < 230; i++) rect(rand(width), 116 + rand(29), rand(5) + 1, 1, rand(2) ? 0x77ae3c : 0xd6e551);
  // Branches frame the bay.
  for (const trunk of [
    [[-10, 96], [14, 56], [21, 25], [28, 12], [57, -8]],
    [[261, 130], [228, 70], [203, 47], [201, 28], [176, 6], [139, -8]],
    [[239, 81], [237, 34], [225, 7]],
  ] as Point[][]) {
    stroke(trunk, 9, 0x48273c);
    stroke(trunk, 6, 0x804034);
    stroke(trunk, 3, 0xb76038);
  }
  for (const [x, y, r] of [[0, 39, 19], [27, 21, 20], [48, 0, 21], [4, 0, 26],
    [202, 7, 18], [230, 15, 32], [253, 43, 25], [177, 0, 17], [140, -9, 15], [6, 73, 16]] as const) {
    grove(x, y, r, leaves);
  }
  for (const [x, y, r] of [[12, 26, 6], [40, 19, 7], [58, 4, 4], [23, 46, 5],
    [188, 13, 6], [214, 27, 9], [246, 17, 7], [234, 49, 5], [6, 66, 8]] as const) citrus(x, y, r);
  for (const [x, y] of [[4, 100], [28, 108], [48, 118], [210, 105], [234, 87], [252, 76]] as Point[]) {
    grove(x, y, 20, meadow);
  }

  // Woven basket and a falling orange.
  oval(155, 130, 39, 4, 0x618931);
  oval(155, 127, 31, 4, 0x346138);
  const wood = 0x50283a;
  for (const [size, c] of [[4, wood], [2, 0xbf612a], [1, 0xffb53c]] as const) {
    stroke([[130, 109], [135, 96], [143, 90], [150, 88], [160, 88], [167, 90], [175, 96], [180, 109]], size, c);
  }
  oval(155, 106, 29, 7, wood);
  citrus(168, 102, 9);
  citrus(144, 102, 8);
  citrus(156, 100, 8);
  for (let j = 0; j < 23; j++) {
    const dx = 29 - Math.floor(j / 3);
    rect(155 - dx, 107 + j, 2 * dx + 1, 1, wood);
    if (j >= 21) continue;
    rect(157 - dx, 107 + j, 2 * dx - 3, 1, j % 6 === 0 ? 0x8a3c28 : 0xd9772c);
    for (let i = -2; i < 3; i++) {
      const x = 151 + i * 10 + Math.floor(j / 6) % 2 * 4;
      if (x + 7 >= 155 + dx || x <= 156 - dx) continue;
      rect(x, 107 + j, 6, 1, j % 6 === 1 ? 0xffdf72 : 0xf59a30);
    }
  }
  rect(123, 105, 65, 7, wood);
  rect(125, 106, 61, 4, 0xed8530);
  rect(125, 106, 53, 2, 0xffd857);
  for (let i = 0; i < 3; i++) {
    rect(151 + i * 5, 29 + rand(6), 1, 19, 0xfffee4);
  }
  citrus(154, 63, 12);
  gleam(135, 63, 2);
  gleam(172, 49, 2);
  gleam(165, 78, 1);
  for (const x of [0, 24, 49, 78, 97, 213, 234, 256]) grove(x, 151 - Math.floor(Math.abs(133 - x) / 6), 15, leaves);
  for (let i = 0; i < 40; i++) {
    const x = rand(99) + rand(2) * 192;
    const y = 116 + rand(27);
    oval(x, y, 2, 2, rand(2) ? 0xfff2c4 : 0xffa744);
    rect(x, y, 1, 1, 0xde5633);
  }
}

function pine(x: number, y: number, h: number, c: number) {
  rect(x - 1, y - h, 3, h, c);
  for (let j = 0; j < h - 4; j++) {
    const r = Math.max(0, Math.floor(j / 5 + j % 8 / 2) - 2);
    rect(x - r, y - h + j, 2 * r + 1, 1, c);
  }
}

function serpent() {
  seed = 526;
  const night = 0x141244;
  const pineInk = 0x181741;
  const leaves = [0x161741, 0x253061, 0x235578, 0x3c9394];
  rect(0, 0, width, height, 0x353178);
  rect(0, 23, width, 80, 0x534a9f);
  rect(0, 44, width, 60, 0x806aba);
  for (let i = 0; i < 80; i++) rect(rand(width), rand(62), 1, 1, 0xffe9cf);
  oval(82, 44, 30, 30, 0x9387d4);
  oval(82, 44, 25, 25, 0xffdfaf);
  oval(82, 42, 23, 23, 0xfff5d6);
  oval(72, 32, 4, 4, 0xffe8bc);
  oval(65, 40, 2, 2, 0xffe8bc);
  for (const [x, y] of [[48, 23], [109, 13], [126, 35], [162, 16], [205, 26]] as Point[]) gleam(x, y, 1);
  for (let j = 0; j < 42; j++) rect(rand(196), 51 + rand(29), 7 + rand(24), 1, 0xe7a6c2);
  banks(0x5657a3, [[0, 33], [62, 69], [91, 77], [146, 50], [227, 41], [256, 63]]);
  for (let i = 0; i < 65; i++) {
    const x = rand(256);
    pine(x, 83, 7 + rand(10) + Math.floor(Math.abs(x - 82) / 5), 0x33387e);
  }
  water(83, 82, 0x3867ac, 0x383e8d, 0x8993df, 0xffd5a5);
  for (const x of [6, 12, 24, 35, 44, 53, 117, 129, 158, 177, 201, 218, 228, 250]) {
    pine(x, 97, 32 + rand(49), 0x21235b);
  }
  for (const x of [0, 16, 234, 249]) rect(x, 0, 8 + rand(8), height, pineInk);
  for (const x of [13, 30, 49, 200, 220, 248]) {
    const y = 12 + rand(40);
    rect(x, 0, 2, y, pineInk);
    for (let j = 0; j < y; j += 6) oval(x + (j % 4 ? -1 : 2), j, 2, 2, 0x297583);
  }
  for (const x of [1, 23, 41, 65, 154, 185, 203, 223, 253]) grove(x, -6, 11 + rand(13), leaves);
  banks(0x17173d, [[0, 83], [50, 100], [100, 112], [186, 98], [256, 78]]);
  for (const x of [0, 26, 42, 230, 251]) grove(x, 90, 14 + rand(12), leaves);
  oval(157, 121, 106, 15, 0x215075);
  oval(155, 117, 78, 13, 0x368287);
  oval(153, 117, 66, 10, 0x153156);

  // Follow the same path for the outline, the scales and the rim light.
  const coil: Point[] = [[59, 97], [65, 109], [85, 116], [103, 113], [120, 98],
    [132, 95], [144, 98], [159, 110], [172, 115], [193, 113], [202, 106],
    [203, 95], [198, 86], [188, 81], [162, 81], [150, 77], [146, 66], [149, 59]];
  stroke(coil, 10, night);
  stroke(coil, 8, 0x119580);
  stroke(coil.map(([x, y]) => [x, y - 2]), 6, 0x3bd36f);
  stroke(coil.map(([x, y]) => [x, y - 6]), 2, 0xadf373);
  for (const [x, y] of [[76, 110], [91, 114], [107, 108], [123, 96], [140, 96],
    [154, 104], [168, 112], [186, 112], [200, 104], [197, 88], [181, 81], [168, 79]] as Point[]) {
    oval(x, y, 3, 3, 0x208b65);
    rect(x - 1, y - 1, 2, 2, 0x46c660);
  }
  stroke([[158, 59], [177, 59], [181, 56]], 1, 0xff628c);
  stroke([[177, 59], [181, 62]], 1, 0xff628c);
  oval(146, 54, 22, 16, night);
  oval(156, 56, 16, 12, night);
  oval(146, 54, 20, 14, 0x189671);
  oval(147, 52, 19, 12, 0x42d36a);
  oval(155, 56, 15, 10, 0x42d36a);
  oval(153, 62, 12, 4, 0xd6f786);
  stroke([[145, 56], [148, 59], [166, 59]], 0, night);
  oval(135, 57, 3, 1, 0xffa66d);
  rect(163, 53, 2, 2, night);
  for (const x of [159, 142]) {
    oval(x, 45, 7, 9, night);
    oval(x, 45, 5, 7, 0xfffee2);
    oval(x + 2, 46, 3, 5, night);
    rect(x + 2, 42, 2, 2, 0xffffff);
  }
  oval(197, 53, 9, 9, night);
  oval(197, 53, 7, 7, 0xe23360);
  oval(196, 51, 5, 5, 0xff6461);
  rect(193, 48, 3, 3, 0xffffce);
  stroke([[197, 45], [201, 40]], 1, 0x96ed88);
  gleam(207, 42, 2);
  gleam(191, 66, 1);
  for (const x of [0, 30, 58, 112, 160, 192, 230, 254]) grove(x, x < 90 || x > 210 ? 137 : 157, 16, leaves);
  for (let i = 0; i < 36; i++) {
    const x = rand(width);
    const y = 63 + rand(78);
    if (x > 53 && x < 221 && y < 130) continue;
    oval(x, y, 2, 2, 0x4ab79d);
    rect(x - 1, y - 1, 2, 2, 0xfff56f);
  }
}

function bricks() {
  seed = 54;
  const edge = 0x231942;
  rect(0, 0, width, height, 0x5d4599);
  rect(0, 17, width, 99, 0x9b58a4);
  rect(0, 35, width, 90, 0xe27191);
  rect(0, 49, width, 70, 0xff9176);
  rect(0, 71, width, 51, 0xffbd66);
  for (let j = 0; j < 80; j++) rect(rand(width), rand(53), 1, 1, 0xffebc3);
  oval(69, 74, 26, 26, 0xffdf74);
  oval(69, 74, 22, 22, 0xfff6af);
  for (let i = 0; i < 28; i++) rect(rand(width) - 24, 55 + rand(40), 10 + rand(48), 1, 0xffcf78);
  banks(0xc35880, [[0, 43], [48, 80], [92, 83], [143, 63], [175, 76], [215, 54], [256, 61]]);
  banks(0x82417c, [[0, 61], [34, 79], [54, 87], [110, 93], [162, 73], [214, 81], [256, 54]]);
  water(89, 69, 0xa65587, 0x844675, 0xed7981, 0xffe482);
  for (const [x, y] of [[35, 48], [99, 72], [182, 63], [227, 49]] as Point[]) gleam(x, y, 2);
  for (let i = 0; i < 28; i++) {
    const x = rand(49) + 211 * rand(2);
    const h = 14 + rand(59);
    const c = rand(2) ? edge : 0x453165;
    rect(x, 133 - h, 13, h + 14, c);
    rect(x + 6, 125 - h, 1, 8, c);
    rect(x + 2, 132 - h, 9, 1, 0xfe9978);
    for (let j = 0; j < h - 5; j += 5) rect(x + 4 * rand(3) + 1, 136 - h + j, 2, 3, 0xf3a397);
  }
  banks(edge, [[0, 91], [60, 134], [103, 137], [160, 134], [202, 125], [256, 90]]);
  rect(0, 134, 256, 10, edge);
  for (let i = 0; i < 15; i++) stroke([[65 + i * 9, 127], [0 + i * 18, 143]], 0, 0xc24f89);
  for (const y of [130, 134, 141]) rect(0, y, width, 1, 0xe56485);

  function block(x: number, y: number, w: number, c: number, top: number, shade: number) {
    rect(x - 2, y - 2, w + 4, 16, edge);
    rect(x, y, w, 12, shade);
    rect(x, y, w, 9, c);
    rect(x, y, w, 2, top);
    rect(x, y, 2, 8, top);
    rect(x + 2, y + 2, 3, 1, 0xfff6d2);
    rect(x + w - 3, y + 2, 3, 8, shade);
  }
  for (let i = 0; i < 5; i++) {
    const x = 35 + 38 * i;
    block(x, 12, 33, 0xec4060, 0xffa082, 0xb02757);
    if (i !== 3) block(x, 29, 33, 0xff9a34, 0xffea85, 0xe85427);
    if (i < 2 || i === 4) block(x, 46, 33, 0x32d4db, 0xa9ffeb, 0x2571b7);
  }
  for (let i = 0; i < 17; i++) {
    const x = 167 + rand(36) - 19;
    const y = 31 + rand(22);
    rect(x, y, 2 + rand(4), 2 + rand(3), rand(2) ? 0xffe07b : 0xe9543c);
  }
  block(90, 119, 76, 0x478efa, 0x99f4ff, 0x343398);
  rect(103, 121, 50, 6, 0x78d0ff);
  for (let x = 120; x < 138; x += 4) rect(x, 123, 2, 2, 0x343398);
  for (let i = 36; i >= 0; i--) {
    const x = 112 + i;
    const y = 116 - i;
    const r = Math.floor(i / 4);
    oval(x, y, r, r, 0xff6435);
    oval(x + 1, y - 1, Math.floor(i / 6), Math.floor(i / 6), 0xffc936);
  }
  oval(150, 77, 12, 12, edge);
  oval(150, 77, 10, 10, 0xf69932);
  oval(149, 75, 8, 8, 0xffec6a);
  oval(147, 73, 4, 4, 0xfffdec);
  gleam(167, 58, 3);
  gleam(129, 72, 1);
}

function cover(id: string, draw: () => void) {
  draw();
  writeFileSync(new URL("../src/ui/art/" + id + ".png", import.meta.url), encodePng(pixels, width, height));
}

cover("cueillette", harvest);
cover("serpentin", serpent);
cover("rebonds", bricks);
