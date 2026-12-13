import { afterEach, describe, expect, it, vi } from "vitest";
import {
  courseProgress, keepTrial, markProgress, progressFor, savedCode, saveCode, savedDrawing, saveDrawing,
  savedTrial, saveTrial, unsavedCode,
} from "../../src/ui/progress.ts";
import { blank, mascot } from "../../src/ui/drawing.ts";

function localStorageWith(values: Record<string, string> = {}) {
  const storage = new Map(Object.entries(values));
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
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

  const lessons = ["a", "b", "c"].map((id) => ({ id }));
  const resume = () => courseProgress(lessons).resume?.id;

  it("resumes the last unfinished visit, including after reviewing a completed lesson", () => {
    localStorageWith();
    expect(resume()).toBe("a");
    markProgress("a", "reussie");
    markProgress("b", "en-cours");
    markProgress("c", "en-cours");
    markProgress("a", "en-cours");
    expect(resume()).toBe("c");
    markProgress("c", "reussie");
    expect(resume()).toBe("b");
    markProgress("b", "reussie");
    expect(courseProgress(lessons)).toMatchObject({ done: 3, resume: undefined });
  });

  it("continues after an out-of-order success, then wraps to the first gap", () => {
    localStorageWith({ "pdp:progress": '{"gone":"reussie"}', "pdp:last-lesson": "gone" });
    expect(courseProgress(lessons).done).toBe(0);
    expect(resume()).toBe("a");
    markProgress("b", "reussie");
    expect(resume()).toBe("c");
    markProgress("c", "reussie");
    expect(resume()).toBe("a");
  });

  it("finds old attempts before the first untouched lesson", () => {
    localStorageWith({ "pdp:progress": '{"b":"en-cours"}' });
    expect(resume()).toBe("b");
  });

  it("keeps trials separate from the pupil's code even if storage is blocked", () => {
    localStorageWith({ "pdp:trial:blocked": '{"code":42}' });
    expect(savedTrial("blocked")).toBeUndefined();
    vi.stubGlobal("localStorage", undefined);
    const trial = { kind: "example", code: "print(2)", edited: true } as const;
    expect(saveCode("blocked", "print(1)")).toBe(false);
    expect(saveTrial("blocked", trial)).toBe(false);
    expect(savedTrial("blocked")).toEqual(trial);
    expect(keepTrial("blocked", trial)).toBe(false);
    expect(savedTrial("blocked")).toEqual(trial);
    expect(unsavedCode("blocked")).toBe(true);
    saveTrial("blocked", undefined);
    expect(savedTrial("blocked")).toBeUndefined();
    expect(savedCode("blocked", "")).toBe("print(1)");
  });

  it("can retry a failed replacement without losing either saved version", () => {
    const storage = localStorageWith();
    const trial = { kind: "file", code: "print(2)", edited: true } as const;
    saveCode("full", "print(1)");
    saveTrial("full", trial);
    const set = vi.spyOn(localStorage, "setItem").mockImplementationOnce(() => {
      throw new DOMException("Full", "QuotaExceededError");
    });
    expect(keepTrial("full", trial)).toBe(false);
    expect(savedCode("full", "")).toBe("print(1)");
    expect(savedTrial("full")).toEqual(trial);
    expect(unsavedCode("full")).toBe(false);
    set.mockRestore();
    expect(keepTrial("full", trial)).toBe(true);
    expect(storage.get("pdp:code:full")).toBe(trial.code);
    expect(storage.has("pdp:trial:full")).toBe(false);
    expect(savedTrial("full")).toBeUndefined();
  });

  it("retains an empty drawing and ignores malformed local data", () => {
    localStorageWith({ "pdp:drawing": "x".repeat(64), "pdp:code:bac-a-sable": "print(1)" });
    expect(savedDrawing()).toBe(mascot);
    expect(saveDrawing(blank)).toBe(true);
    expect(saveDrawing("invalid")).toBe(false);
    expect(savedDrawing()).toBe(blank);
    expect(savedCode("bac-a-sable", "")).toBe("print(1)");
  });
});
