export type RGB = readonly [red: number, green: number, blue: number];

export function pack565(red: number, green: number, blue: number): number {
  return ((red & 0xf8) << 8) | ((green & 0xfc) << 3) | (blue >>> 3);
}

export function expand565(color: number): RGB {
  const red = color >>> 11;
  const green = (color >>> 5) & 63;
  const blue = color & 31;
  return [(red << 3) | (red >>> 2), (green << 2) | (green >>> 4), (blue << 3) | (blue >>> 2)];
}
