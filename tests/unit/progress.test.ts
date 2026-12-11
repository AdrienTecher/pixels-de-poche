import { afterEach, describe, expect, it, vi } from "vitest";
import { markProgress, progressFor, savedCode, saveCode } from "../../src/ui/progress.ts";

function localStorageWith(values: Record<string, string> = {}) {
  const storage = new Map(Object.entries(values));
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  });
  return storage;
}

afterEach(() => vi.unstubAllGlobals());

describe("progress", () => {
  it("keeps earlier attempts and never replaces completed progress on revisits", () => {
    const storage = localStorageWith({ "pdp:progress": '{"00-bienvenue":"en-cours"}' });
    markProgress("00-bienvenue", "reussie");
    markProgress("01-rectangles", "en-cours");
    markProgress("00-bienvenue", "en-cours");

    expect(progressFor("00-bienvenue")).toBe("reussie");
    expect(JSON.parse(storage.get("pdp:progress") ?? "{}")).toEqual({
      "00-bienvenue": "reussie",
      "01-rectangles": "en-cours",
    });
  });

  it("recovers from invalid progress and preserves an intentionally empty editor", () => {
    const storage = localStorageWith({ "pdp:progress": "{" });
    expect(progressFor("00-bienvenue")).toBeUndefined();
    expect(savedCode("00-bienvenue", "pass")).toBe("pass");
    saveCode("00-bienvenue", "");
    expect(savedCode("00-bienvenue", "pass")).toBe("");
    expect(storage.get("pdp:code:00-bienvenue")).toBe("");
  });
});
