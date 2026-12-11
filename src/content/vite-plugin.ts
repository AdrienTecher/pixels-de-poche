import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { pythonLanguage } from "@codemirror/lang-python";
import { highlightCode } from "@lezer/highlight";
import MarkdownIt from "markdown-it";
import type { Plugin } from "vite";
import type { RenderedLesson } from "virtual:lessons";
import { pythonHighlight } from "../ui/highlight.ts";
import { strings } from "../ui/strings.ts";
import { parseLesson } from "./parse.ts";

const lessonModule = "\0virtual:lessons";
const pageModule = "\0virtual:pages";

function createMarkdown() {
  const markdown = new MarkdownIt({ html: false, typographer: true });
  const fence = markdown.renderer.rules.fence;
  markdown.renderer.rules.fence = (tokens, index, options, env, renderer) => {
    const token = tokens[index];
    if (!token || token.info.trim().split(/\s+/)[0] !== "python") {
      return fence?.(tokens, index, options, env, renderer) ?? "";
    }
    const source = token.content;
    const escape = markdown.utils.escapeHtml;
    let highlighted = "";
    highlightCode(source, pythonLanguage.parser.parse(source), pythonHighlight, (text, classes) => {
      highlighted += classes ? `<span class="${classes}">${escape(text)}</span>` : escape(text);
    }, () => { highlighted += "\n"; });
    return `<div class="code-example"><pre><code class="language-python">${highlighted}</code></pre>`
      + `<button type="button" class="button button-small" data-snippet="${escape(source)}">${strings.tryCode}</button></div>\n`;
  };
  return markdown;
}

function markdownFiles(directory: string) {
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true })
    .filter((file) => file.isFile() && file.name.endsWith(".md"))
    .map((file) => join(directory, file.name))
    .sort();
}

export function lessonContent(): Plugin {
  const markdown = createMarkdown();
  let lessonDir: string;
  let pageDir: string;
  return {
    name: "pixels-content",
    configResolved(config) {
      lessonDir = join(config.root, "content", "lessons");
      pageDir = join(config.root, "content", "pages");
    },
    resolveId(id) {
      if (id === "virtual:lessons" || id === "virtual:pages") return `\0${id}`;
    },
    load(id) {
      if (id === lessonModule) {
        this.addWatchFile(lessonDir);
        const lessons: RenderedLesson[] = markdownFiles(lessonDir).map((file) => {
          this.addWatchFile(file);
          let result: ReturnType<typeof parseLesson>;
          try {
            result = parseLesson(file, readFileSync(file, "utf8"));
          } catch (error) {
            this.error(`${file}: ${error instanceof Error ? error.message : String(error)}`);
          }
          if (!result.ok) this.error(`${result.error.file}: ${result.error.message}`);
          const lesson = result.value;
          return { ...lesson, bodyHtml: markdown.render(lesson.body), defiHtml: markdown.render(lesson.defi) };
        });
        lessons.sort((a, b) => a.order - b.order);
        return `export default ${JSON.stringify(lessons)};`;
      }
      if (id === pageModule) {
        this.addWatchFile(pageDir);
        const pages = Object.fromEntries(markdownFiles(pageDir).map((file) => {
          this.addWatchFile(file);
          // Pages carry a frontmatter title like lessons; the page shell renders it, not the body.
          const body = readFileSync(file, "utf8").replace(/\r\n/g, "\n").replace(/^---\n[\s\S]*?\n---\n/, "");
          return [basename(file, ".md"), markdown.render(body)];
        }));
        return `export default ${JSON.stringify(pages)};`;
      }
    },
    hotUpdate({ file, server }) {
      if (!file.endsWith(".md")) return;
      const moduleId = file.startsWith(`${lessonDir}/`) ? lessonModule
        : file.startsWith(`${pageDir}/`) ? pageModule : undefined;
      if (!moduleId) return;
      const module = this.environment.moduleGraph.getModuleById(moduleId);
      if (module) this.environment.moduleGraph.invalidateModule(module);
      server.ws.send({ type: "full-reload" });
      return [];
    },
  };
}
