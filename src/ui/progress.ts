import { isDrawing, mascot } from "./drawing.ts";

export type Progress = "en-cours" | "reussie";

// Choose once at page load. Hash navigation and reloads stay in the same
// mode. A blocked classroom store must never fall back to personal drafts.
export const classroomMode = typeof window !== "undefined"
  && new URLSearchParams(window.location.search).get("mode") === "classe";

function storage() {
  return classroomMode ? sessionStorage : localStorage;
}

const progressKey = "pdp:progress";
const lastLessonKey = "pdp:last-lesson";
const drawingKey = "pdp:drawing";
const codeKey = (id: string) => `pdp:code:${id}`;
const trialKey = (id: string) => `pdp:trial:${id}`;
const memory = new Map<string, string | undefined>();

function read(key: string) {
  if (memory.has(key)) return memory.get(key);
  try {
    return storage().getItem(key) ?? undefined;
  } catch {
    return undefined;
  }
}

function write(key: string, value: string | undefined, onFailure: "remember" | "preserve" = "remember"): boolean {
  try {
    if (value === undefined) storage().removeItem(key);
    else storage().setItem(key, value);
  } catch {
    if (onFailure === "remember") memory.set(key, value);
    return false;
  }
  memory.delete(key);
  return true;
}

function readProgress(): Record<string, Progress> {
  try {
    const saved: unknown = JSON.parse(read(progressKey) ?? "{}");
    if (typeof saved !== "object" || saved === null) return {};
    return Object.fromEntries(Object.entries(saved)
      .filter((entry): entry is [string, Progress] => entry[1] === "en-cours" || entry[1] === "reussie"));
  } catch {
    return {};
  }
}

export function progressFor(id: string) {
  return readProgress()[id];
}

export function markProgress(id: string, status: Progress) {
  const progress = readProgress();
  if (progress[id] === "reussie") return;
  write(lastLessonKey, id);
  write(progressKey, JSON.stringify({ ...progress, [id]: status }));
}

export function courseProgress<T extends { id: string }>(lessons: readonly T[]) {
  const states = readProgress();
  const last = read(lastLessonKey);
  const index = lessons.findIndex(({ id }) => id === last);
  const done = lessons.filter(({ id }) => states[id] === "reussie").length;
  // An old bookmark, a deleted lesson or success out of order must never strand a pupil.
  const resume = lessons.find(({ id }) => id === last && states[id] === "en-cours")
    ?? lessons.find(({ id }) => states[id] === "en-cours")
    ?? lessons.slice(index + 1).find(({ id }) => !states[id])
    ?? lessons.find(({ id }) => !states[id]);
  return { states, done, resume };
}

export function savedCode(id: string, starter: string) {
  return read(codeKey(id)) ?? starter;
}

export function saveCode(id: string, code: string) {
  return write(codeKey(id), code);
}

export function unsavedCode(id: string) {
  return memory.has(codeKey(id)) || memory.has(trialKey(id));
}

export function savedDrawing() {
  const drawing = read(drawingKey);
  return isDrawing(drawing) ? drawing : mascot;
}

export function unsavedDrawing() {
  return memory.has(drawingKey);
}

export function saveDrawing(pattern: string) {
  return isDrawing(pattern) && write(drawingKey, pattern);
}

export interface Trial {
  kind: "example" | "solution" | "drawing" | "file";
  code: string;
  edited: boolean;
}

export function savedTrial(id: string): Trial | undefined {
  try {
    const trial = JSON.parse(read(trialKey(id)) ?? "null");
    if ((trial?.kind === "example" || trial?.kind === "solution" || trial?.kind === "drawing" || trial?.kind === "file")
        && typeof trial.code === "string" && typeof trial.edited === "boolean") {
      return trial;
    }
  } catch {
    // A corrupt experiment must not prevent opening the original draft.
  }
}

export function saveTrial(id: string, trial: Trial | undefined) {
  return write(trialKey(id), trial && JSON.stringify(trial));
}

// Keeping an experiment is a transfer between two slots. If storage is full,
// leave both versions intact, including a draft that only exists in memory.
export function keepTrial(id: string, trial: Trial) {
  if (!write(codeKey(id), trial.code, "preserve")) return false;
  saveTrial(id, undefined);
  return true;
}
