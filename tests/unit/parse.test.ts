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
    const text = "---\ntitle: t\nsummary: s\nkind: dessin\nstarter: a\nsolution: b\ndefi: c\ngolden:\n  keys: [{at: 1, key: KEY_NOPE, down: true}]\n---\nbody";
    expect(parseLesson("01-x.md", text).ok).toBe(false);
  });
});
