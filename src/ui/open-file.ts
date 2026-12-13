import { button, element } from "./dom.ts";
import { strings } from "./strings.ts";

type FileResult = { code: string } | { error: string };

export async function readProgram(file: File): Promise<FileResult> {
  if (!file.name.toLowerCase().endsWith(".py")) return { error: strings.wrongFile };
  // Bound allocation before reading a selection on a phone.
  if (file.size > 1_000_000) return { error: strings.fileTooLarge };
  try {
    const source = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
    if (source.includes("\0")) return { error: strings.unreadableFile };
    if (!source.trim()) return { error: strings.emptyFile };
    return { code: source.replace(/\r\n?/g, "\n") };
  } catch {
    return { error: strings.unreadableFile };
  }
}

export function createFilePicker(open: (code: string) => void) {
  const input = element("input");
  input.type = "file";
  input.accept = ".py";
  input.hidden = true;
  input.setAttribute("aria-label", strings.openFile);
  const control = button(strings.openFile, () => input.click(), "button open-file");
  const feedback = element("p", "file-error");
  feedback.setAttribute("role", "status");
  let selection = 0;
  input.addEventListener("change", async () => {
    const file = input.files?.[0];
    if (!file) return;
    const request = ++selection;
    input.value = "";
    feedback.textContent = "";
    const result = await readProgram(file);
    if (!input.isConnected || request !== selection) return;
    if ("error" in result) feedback.textContent = result.error;
    else open(result.code);
  });
  return { input, control, feedback };
}
