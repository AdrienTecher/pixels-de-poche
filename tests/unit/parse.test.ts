import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseLesson } from "../../src/content/parse.ts";

const dir = new URL("../../content/lessons/", import.meta.url);

describe("parseLesson", () => {
  it("parses every lesson in content/lessons", () => {
    const files = readdirSync(dir).filter((f) => f.endsWith(".md"));
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      const r = parseLesson(f, readFileSync(new URL(f, dir), "utf8"));
      expect(r, f).toMatchObject({ ok: true });
    }
  });

  it("rejects a bad file name and a missing field", () => {
    expect(parseLesson("bienvenue.md", "---\ntitle: x\n---\nbody").ok).toBe(false);
    const r = parseLesson("01-x.md", "---\ntitle: x\nsummary: y\nkind: dessin\n---\nbody");
    expect(r).toMatchObject({ ok: false, error: { message: expect.stringContaining("starter") } });
  });

  it("rejects an unknown key in golden.keys", () => {
    const text = readFileSync(new URL("00-bienvenue.md", dir), "utf8")
      .replace("ms: 500", "keys: [{at: 1, key: KEY_NOPE, down: true}]");
    expect(parseLesson("01-x.md", text).ok).toBe(false);
  });

  it("only accepts distinct prediction options with feedback and a single correct choice", () => {
    const source = readFileSync(new URL("00-bienvenue.md", dir), "utf8");
    for (const broken of [
      source.replace("correct: true", "correct: false"),
      source.replace("label:", "correct: true, label:"),
      source.replace("feedback:", "missing:"),
      source.replace("À droite", "Plus haut"),
    ]) {
      expect(parseLesson("00-x.md", broken)).toMatchObject({ ok: false });
    }
  });

  it("reports malformed schedules without throwing or accepting prototype keys", () => {
    const source = readFileSync(new URL("00-bienvenue.md", dir), "utf8");
    for (const keys of ["foo", "[null]", "[{at: 0, key: toString, down: true}]"]) {
      const r = parseLesson("00-x.md", source.replace("ms: 500", `keys: ${keys}`));
      expect(r).toMatchObject({ ok: false, error: { message: expect.stringContaining("golden.keys") } });
    }
  });

  it("requires exactly one explicitly designated game per project", () => {
    const source = readFileSync(new URL("11-cueillette.md", dir), "utf8");
    for (const code of [source.replace("python jeu", "python"), source.replace("python\n", "python jeu\n")]) {
      const r = parseLesson("11-x.md", code);
      expect(r).toMatchObject({ ok: false, error: { message: expect.stringContaining("python jeu") } });
    }
  });
});
