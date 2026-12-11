import { tagHighlighter, tags } from "@lezer/highlight";

export const pythonHighlight = tagHighlighter([
  { tag: [tags.keyword, tags.bool, tags.null], class: "syntax-keyword" },
  { tag: [tags.string, tags.special(tags.string)], class: "syntax-string" },
  { tag: tags.number, class: "syntax-number" },
  { tag: tags.comment, class: "syntax-comment" },
  { tag: [tags.function(tags.definition(tags.variableName)), tags.function(tags.variableName)], class: "syntax-function" },
]);
