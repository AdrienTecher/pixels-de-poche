import { readFileSync, readdirSync } from "node:fs";
import { pythonLanguage } from "@codemirror/lang-python";
// @ts-expect-error The MicroPython package ships without type declarations.
import { loadMicroPython } from "@micropython/micropython-webassembly-pyscript";
import MarkdownIt from "markdown-it";
import { parseLesson } from "../src/content/parse.ts";

const directory = new URL("../content/lessons/", import.meta.url);
const allowedModules = new Set(["kandinsky", "ion", "time", "random", "math"]);
const markdown = new MarkdownIt();
const micropython: {
  globals: { set(name: string, value: string): void };
  runPython(source: string): unknown;
} = await loadMicroPython();

function checkRestrictions(source: string): string | undefined {
  let reason: string | undefined;
  pythonLanguage.parser.parse(source).iterate({
    enter(node) {
      if (reason) return false;
      if (node.name === "FormatString") reason = "f-strings are not allowed";
      if (node.name === "AssignOp" && source.slice(node.from, node.to) === ":=") {
        reason = "assignment expressions (:=) are not allowed";
      }
      if (node.name !== "ImportStatement") return;

      const cursor = node.node.cursor();
      if (!cursor.firstChild()) return;
      const fromImport = cursor.name === "from";
      const names: string[] = [];
      let name = "";
      let alias = false;
      while (cursor.nextSibling()) {
        const token = cursor.name;
        if (fromImport && token === "import") break;
        if (token === ",") {
          names.push(name);
          name = "";
          alias = false;
        } else if (token === "as") {
          alias = true;
        } else if (!alias && token !== "Comment") {
          name += source.slice(cursor.from, cursor.to);
        }
      }
      names.push(name);
      const invalid = names.find((module) => !allowedModules.has(module));
      if (invalid !== undefined) reason = `import of ${invalid || "(missing module)"} is not allowed`;
    },
  });
  return reason;
}

function checkPython(source: string): string | undefined {
  const restriction = checkRestrictions(source);
  try {
    micropython.globals.set("lesson_source", source);
    micropython.runPython("compile(lesson_source, 'x', 'exec')");
  } catch (error) {
    return restriction ?? String(error).trim().replace(/\s*\n\s*/g, " ");
  }
  return restriction;
}

const files = readdirSync(directory).filter((file) => file.endsWith(".md")).sort();
for (const file of files) {
  const id = file.slice(0, -3);
  try {
    const lesson = parseLesson(file, readFileSync(new URL(file, directory), "utf8"));
    if (!lesson.ok) {
      console.error(`FAIL ${id} frontmatter: ${lesson.error.message}`);
      process.exitCode = 1;
      continue;
    }

    const { starter, solution, check, body } = lesson.value;
    const blocks: [string, string][] = [["starter", starter], ["solution", solution]];
    const fences = markdown.parse(body, {}).filter(
      (token) => token.type === "fence" && token.info.trim().split(/\s+/)[0] === "python",
    );
    for (const [index, fence] of fences.entries()) {
      blocks.push([`example ${index + 1}`, fence.content]);
    }
    if (check !== undefined) blocks.push(["check", check]);

    let passed = true;
    for (const [block, source] of blocks) {
      const reason = checkPython(source);
      if (reason === undefined) continue;
      console.error(`FAIL ${id} ${block}: ${reason}`);
      passed = false;
      process.exitCode = 1;
    }
    if (passed) console.log(`ok ${id}`);
  } catch (error) {
    console.error(`FAIL ${id} frontmatter: ${error}`);
    process.exitCode = 1;
  }
}
