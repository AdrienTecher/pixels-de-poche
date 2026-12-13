// Parses one lesson file. Shared by the Vite content plugin and scripts/golden.ts,
// so a malformed lesson fails the build and the golden run the same way.
import MarkdownIt from "markdown-it";
import { parse as parseYaml } from "yaml";
import { KEYS, type Result } from "../runtime/contract.ts";
import type { ContentError, Game, GoldenSpec, KeyStep, Lesson, LessonKind, Prediction } from "./schema.ts";

const FRONTMATTER = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/;
const ID = /^(\d{2})-[a-z0-9-]+$/;
const KINDS: readonly LessonKind[] = ["dessin", "interactif", "projet"];

type Fields = Record<string, unknown>;

const markdown = new MarkdownIt();

function isRecord(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nonempty(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function parseGame(raw: unknown, body: string): Result<Game, string> {
  if (!isRecord(raw) || !nonempty(raw.title) || !nonempty(raw.instructions)) {
    return { ok: false, error: "game.title et game.instructions requis pour un projet" };
  }
  const examples = markdown.parse(body, {}).filter((token) =>
    token.type === "fence" && token.info.trim() === "python jeu");
  const code = examples[0]?.content;
  if (examples.length !== 1 || !nonempty(code)) {
    return { ok: false, error: "marque un seul exemple complet avec « python jeu »" };
  }
  return { ok: true, value: { title: raw.title, instructions: raw.instructions, code } };
}

function parsePrediction(raw: unknown): Result<Prediction, string> {
  if (!isRecord(raw) || !nonempty(raw.question) || !Array.isArray(raw.options) || raw.options.length < 2) {
    return { ok: false, error: "prediction doit proposer une question et au moins deux réponses" };
  }
  const options: Prediction["options"] = [];
  for (const option of raw.options) {
    if (!isRecord(option) || !nonempty(option.label) || !nonempty(option.feedback)
      || (option.correct !== undefined && typeof option.correct !== "boolean")) {
      return { ok: false, error: "réponse de prediction invalide" };
    }
    options.push({ label: option.label, feedback: option.feedback, correct: option.correct === true });
  }
  if (new Set(options.map(({ label }) => label)).size !== options.length
    || options.filter(({ correct }) => correct).length !== 1) {
    return { ok: false, error: "prediction doit avoir des réponses distinctes dont une seule correcte" };
  }
  return { ok: true, value: { question: raw.question, options } };
}

function parseGolden(raw: unknown): Result<GoldenSpec, string> {
  if (raw === undefined) return { ok: true, value: { ms: 2000, keys: [], seed: 1 } };
  if (!isRecord(raw)) return { ok: false, error: "golden doit être un objet" };
  const g = raw;
  const ms = g.ms ?? 2000;
  const seed = g.seed ?? 1;
  if (typeof ms !== "number" || !Number.isFinite(ms) || ms <= 0) return { ok: false, error: "golden.ms doit être > 0" };
  if (typeof seed !== "number" || !Number.isFinite(seed)) return { ok: false, error: "golden.seed doit être un nombre" };
  const keys: KeyStep[] = [];
  const steps = g.keys ?? [];
  if (!Array.isArray(steps)) return { ok: false, error: "golden.keys doit être une liste" };
  for (const [i, s] of steps.entries()) {
    if (!isRecord(s) || typeof s.at !== "number" || !Number.isFinite(s.at) || s.at < 0
      || typeof s.key !== "string" || !Object.hasOwn(KEYS, s.key) || typeof s.down !== "boolean") {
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
    const raw: unknown = parseYaml(match[1] ?? "");
    if (!isRecord(raw)) return fail("frontmatter YAML invalide");
    fields = raw;
  } catch (e) {
    return fail(`YAML invalide : ${(e as Error).message}`);
  }
  const required = ["title", "summary", "starter", "solution", "defi", "hint", "observe"] as const;
  const values = {} as Record<(typeof required)[number], string>;
  for (const key of required) {
    const value = fields[key];
    if (!nonempty(value)) return fail(`champ « ${key} » manquant ou vide`);
    values[key] = value.trimEnd();
  }
  const { title, summary, starter, solution, defi, hint, observe } = values;
  const check = fields.check;
  if (check !== undefined && !nonempty(check)) return fail("champ « check » invalide");
  const kind = fields.kind;
  if (typeof kind !== "string" || !KINDS.includes(kind as LessonKind)) {
    return fail(`kind doit valoir ${KINDS.join(", ")}`);
  }
  const golden = parseGolden(fields.golden);
  if (!golden.ok) return fail(golden.error);
  const prediction = parsePrediction(fields.prediction);
  if (!prediction.ok) return fail(prediction.error);
  const body = (match[2] ?? "").trim();
  if (body === "") return fail("corps de leçon vide");
  const game = kind === "projet" ? parseGame(fields.game, body) : undefined;
  if (game && !game.ok) return fail(game.error);
  return {
    ok: true,
    value: {
      id: stem,
      order: Number(idMatch[1]),
      title,
      summary,
      kind: kind as LessonKind,
      game: game?.value,
      prediction: prediction.value,
      hint,
      observe,
      starter: starter + "\n",
      solution: solution + "\n",
      defi: defi + "\n",
      ...(check ? { check: check.trimEnd() + "\n" } : {}),
      golden: golden.value,
      body,
    },
  };
}
