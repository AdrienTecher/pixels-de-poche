export type Progress = "en-cours" | "reussie";

const progressKey = "pdp:progress";
const codeKey = (id: string) => `pdp:code:${id}`;
const memory = new Map<string, string>();

function read(key: string) {
  if (memory.has(key)) return memory.get(key);
  try {
    return localStorage.getItem(key) ?? undefined;
  } catch {
    return undefined;
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    memory.set(key, value);
    return;
  }
  memory.delete(key);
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
  write(progressKey, JSON.stringify({ ...progress, [id]: status }));
}

export function savedCode(id: string, starter: string) {
  return read(codeKey(id)) ?? starter;
}

export function saveCode(id: string, code: string) {
  write(codeKey(id), code);
}
