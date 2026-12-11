import { pythonLanguage } from "@codemirror/lang-python";

const allowedModules = new Set(["kandinsky", "ion", "time", "random", "math"]);

export function restriction(source: string, context: "lesson" | "runtime"): { message: string; line: number } | undefined {
  let offset = 0;
  let reason: string | undefined;
  pythonLanguage.parser.parse(source).iterate({
    enter(node) {
      if (reason) return false;
      if (node.name === "FormatString") {
        offset = node.from;
        reason = "f-strings are not available on the calculator";
        return false;
      }
      if (context === "runtime") return;
      offset = node.from;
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
  return reason === undefined ? undefined : { message: reason, line: source.slice(0, offset).split("\n").length };
}
