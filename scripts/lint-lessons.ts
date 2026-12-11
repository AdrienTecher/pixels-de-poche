import { readFileSync, readdirSync } from "node:fs";
import { restriction } from "../src/runtime/restrictions.ts";
import { loadMicroPython } from "@micropython/micropython-webassembly-pyscript";
import MarkdownIt from "markdown-it";
import { parseLesson } from "../src/content/parse.ts";

const directory = new URL("../content/lessons/", import.meta.url);
const markdown = new MarkdownIt();
const micropython = await loadMicroPython();

function checkPython(source: string): string | undefined {
  const reason = restriction(source, "lesson")?.message;
  try {
    micropython.globals.set("lesson_source", source);
    micropython.runPython("compile(lesson_source, 'x', 'exec')");
  } catch (error) {
    return reason ?? String(error).trim().replace(/\s*\n\s*/g, " ");
  }
  return reason;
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
