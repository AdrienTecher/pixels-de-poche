// Parses one lesson file. Shared by the Vite content plugin and scripts/golden.ts,
// so a malformed lesson fails the build and the golden run the same way.
import { parse as parseYaml } from "yaml";
import { KEYS, type Result } from "../runtime/contract.ts";
import type { ContentError, GoldenSpec, KeyStep, Lesson, LessonKind } from "./schema.ts";

const FRONTMATTER = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/;
const ID = /^(\d{2})-[a-z0-9-]+$/;
const KINDS: readonly LessonKind[] = ["dessin", "interactif", "projet"];

type Fields = Record<string, unknown>;

function str(fields: Fields, key: string, required: true): Result<string, string>;
function str(fields: Fields, key: string, required: false): Result<string | undefined, string>;
function str(fields: Fields, key: string, required: boolean): Result<string | undefined, string> {
  const value = fields[key];
  if (value === undefined && !required) return { ok: true, value: undefined };
  if (typeof value !== "string" || value.trim() === "") {
    return { ok: false, error: `champ « ${key} » manquant ou vide` };
  }
  return { ok: true, value: value.replace(/\s+$/, "") + (key === "title" || key === "summary" ? "" : "\n") };
}

function parseGolden(raw: unknown): Result<GoldenSpec, string> {
  if (raw === undefined) return { ok: true, value: { ms: 2000, keys: [], seed: 1 } };
  if (typeof raw !== "object" || raw === null) return { ok: false, error: "golden doit être un objet" };
  const g = raw as Fields;
  const ms = g.ms ?? 2000;
  const seed = g.seed ?? 1;
  if (typeof ms !== "number" || ms <= 0) return { ok: false, error: "golden.ms doit être > 0" };
  if (typeof seed !== "number") return { ok: false, error: "golden.seed doit être un nombre" };
  const keys: KeyStep[] = [];
  for (const [i, step] of ((g.keys ?? []) as unknown[]).entries()) {
    const s = step as Fields;
    if (typeof s.at !== "number" || typeof s.key !== "string" || !(s.key in KEYS) || typeof s.down !== "boolean") {
      return { ok: false, error: `golden.keys[${i}] invalide (at: nombre, key: KEY_*, down: booléen)` };
    }
    keys.push({ at: s.at, key: s.key as KeyStep["key"], down: s.down });
  }
  return { ok: true, value: { ms, keys, seed } };
}

export function parseLesson(file: string, text: string): Result<Lesson, ContentError> {
  const fail = (message: string): Result<Lesson, ContentError> => ({ ok: false, error: { file, message } });
  const stem = file.replace(/^.*\//, "").replace(/\.md$/, "");
  const idMatch = ID.exec(stem);
  if (!idMatch) return fail("nom de fichier attendu : NN-slug.md");
  const match = FRONTMATTER.exec(text.replace(/\r\n/g, "\n"));
  if (!match) return fail("frontmatter YAML absent");
  let fields: Fields;
  try {
    fields = parseYaml(match[1] ?? "") as Fields;
  } catch (e) {
    return fail(`YAML invalide : ${(e as Error).message}`);
  }
  const title = str(fields, "title", true);
  const summary = str(fields, "summary", true);
  const starter = str(fields, "starter", true);
  const solution = str(fields, "solution", true);
  const defi = str(fields, "defi", true);
  const check = str(fields, "check", false);
  for (const r of [title, summary, starter, solution, defi, check]) if (!r.ok) return fail(r.error);
  const kind = fields.kind;
  if (typeof kind !== "string" || !KINDS.includes(kind as LessonKind)) {
    return fail(`kind doit valoir ${KINDS.join(", ")}`);
  }
  const golden = parseGolden(fields.golden);
  if (!golden.ok) return fail(golden.error);
  const body = (match[2] ?? "").trim();
  if (body === "") return fail("corps de leçon vide");
  return {
    ok: true,
    value: {
      id: stem,
      order: Number(idMatch[1]),
      title: (title as { value: string }).value,
      summary: (summary as { value: string }).value,
      kind: kind as LessonKind,
      starter: (starter as { value: string }).value,
      solution: (solution as { value: string }).value,
      defi: (defi as { value: string }).value,
      ...(check.ok && check.value ? { check: check.value } : {}),
      golden: golden.value,
      body,
    },
  };
}
