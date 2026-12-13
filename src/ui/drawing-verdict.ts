import { SCREEN_HEIGHT, SCREEN_WIDTH } from "../runtime/contract.ts";

/** Drawing checks may finish a correction with one Python pair on a separate line.
 * A coordinate quoted inside the explanation is never a target. */
export function drawingVerdict(message: string): { text: string; pixel?: readonly [number, number] } {
  const pair = /\r?\n\((\d{1,3}), ?(\d{1,3})\)$/.exec(message);
  if (!pair?.index) return { text: message };
  const x = Number(pair[1]);
  const y = Number(pair[2]);
  if (x >= SCREEN_WIDTH || y >= SCREEN_HEIGHT) return { text: message };
  return { text: message.slice(0, pair.index), pixel: [x, y] };
}
