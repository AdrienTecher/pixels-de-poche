// The runtime's public contract. The UI imports only this file and `index.ts`.
// Frozen by the operator: changing it means changing docs/spec.md first.

export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

export const SCREEN_WIDTH = 320;
export const SCREEN_HEIGHT = 222;

/** NumWorks `ion` key codes (Ion::Keyboard::Key). Values are the device's. */
export const KEYS = {
  KEY_LEFT: 0,
  KEY_UP: 1,
  KEY_DOWN: 2,
  KEY_RIGHT: 3,
  KEY_OK: 4,
  KEY_BACK: 5,
  KEY_HOME: 6,
  KEY_ONOFF: 8,
  KEY_SHIFT: 12,
  KEY_ALPHA: 13,
  KEY_XNT: 14,
  KEY_VAR: 15,
  KEY_TOOLBOX: 16,
  KEY_BACKSPACE: 17,
  KEY_EXP: 18,
  KEY_LN: 19,
  KEY_LOG: 20,
  KEY_IMAGINARY: 21,
  KEY_COMMA: 22,
  KEY_POWER: 23,
  KEY_SINE: 24,
  KEY_COSINE: 25,
  KEY_TANGENT: 26,
  KEY_PI: 27,
  KEY_SQRT: 28,
  KEY_SQUARE: 29,
  KEY_SEVEN: 30,
  KEY_EIGHT: 31,
  KEY_NINE: 32,
  KEY_LEFTPARENTHESIS: 33,
  KEY_RIGHTPARENTHESIS: 34,
  KEY_FOUR: 36,
  KEY_FIVE: 37,
  KEY_SIX: 38,
  KEY_MULTIPLICATION: 39,
  KEY_DIVISION: 40,
  KEY_ONE: 42,
  KEY_TWO: 43,
  KEY_THREE: 44,
  KEY_PLUS: 45,
  KEY_MINUS: 46,
  KEY_ZERO: 48,
  KEY_DOT: 49,
  KEY_EE: 50,
  KEY_ANS: 51,
  KEY_EXE: 52,
} as const;

export type KeyName = keyof typeof KEYS;
export type KeyCode = (typeof KEYS)[KeyName];
/** Size of the shared key-state array; every KeyCode is a valid index. */
export const KEY_SLOTS = 64;

export interface PyErrorInfo {
  /** Python exception class, e.g. "NameError", "SyntaxError". */
  type: string;
  /** Exception message as MicroPython printed it (English). */
  message: string;
  /** 1-based line in the pupil's code, or null when unknown. */
  line: number | null;
  /** Raw traceback text. */
  traceback: string;
}

export type ExitReason = "done" | "stopped" | "error";

export type RunEvent =
  | { kind: "output"; text: string }
  | { kind: "error"; error: PyErrorInfo }
  | { kind: "check"; passed: boolean; message: string }
  | { kind: "exit"; reason: ExitReason };

export interface Frame {
  /** RGBA, SCREEN_WIDTH * SCREEN_HEIGHT * 4 bytes, already RGB565-quantized. */
  pixels: Uint8ClampedArray;
  /** Increments on every write; a reader skips the blit when unchanged. */
  generation: number;
}

export interface RunOptions {
  /** Python run after the pupil's code ends normally, in the same globals.
   * It raises AssertionError("message en français") to fail. */
  check?: string;
}

export interface Runtime {
  /** Starts a fresh interpreter on a white screen; stops any previous run. */
  run(code: string, options?: RunOptions): void;
  /** Stops the current run at once (emits exit "stopped"). Idempotent. */
  stop(): void;
  setKey(key: KeyCode, down: boolean): void;
  /** Releases every key, e.g. when the screen loses focus. */
  releaseAllKeys(): void;
  readFrame(): Frame;
  /** Subscribes to run events; returns the unsubscribe function. */
  on(listener: (event: RunEvent) => void): () => void;
  readonly running: boolean;
  dispose(): void;
}

/** Why the runtime cannot start. "not-isolated": SharedArrayBuffer unavailable
 * (cross-origin isolation missing, the service worker has not taken over yet). */
export type RuntimeUnavailable = "not-isolated" | "unsupported-browser";
