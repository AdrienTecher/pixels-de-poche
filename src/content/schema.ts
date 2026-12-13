// Lesson file contract: content/lessons/NN-slug.md = YAML frontmatter + French Markdown body.
import type { KeyName } from "../runtime/contract.ts";

export type LessonKind = "dessin" | "interactif" | "projet";

export interface KeyStep {
  /** Virtual milliseconds since the run started. */
  at: number;
  key: KeyName;
  down: boolean;
}

export interface GoldenSpec {
  /** Virtual time budget; the run is cut there and the screen hashed. */
  ms: number;
  keys: KeyStep[];
  /** Seed applied to `random` before the run, for reproducible frames. */
  seed: number;
}

export interface Game {
  title: string;
  instructions: string;
  /** Complete worked example, before the challenge. */
  code: string;
}

export interface Prediction {
  question: string;
  options: { label: string; feedback: string; correct: boolean }[];
}

export interface Lesson {
  /** File stem, e.g. "00-bienvenue"; also the route segment. */
  id: string;
  order: number;
  title: string;
  /** One line shown on the course map. */
  summary: string;
  kind: LessonKind;
  game?: Game;
  /** A short, ungraded reasoning task before the worked example. */
  prediction: Prediction;
  /** A scaffold, followed by something observable on the screen. */
  hint: string;
  observe: string;
  /** Python the editor opens with. */
  starter: string;
  /** Reference solution; the golden runner executes it. */
  solution: string;
  /** Markdown, the challenge statement. */
  defi: string;
  /** Optional Python check (see RunOptions.check). Absent ⇒ self-assessed. */
  check?: string;
  golden: GoldenSpec;
  /** Markdown body (French). */
  body: string;
}

export interface ContentError {
  file: string;
  message: string;
}
