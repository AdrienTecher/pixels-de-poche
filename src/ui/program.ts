import { button, element } from "./dom.ts";
import { strings } from "./strings.ts";

interface Script {
  filename: string;
  code: string;
}

export interface Program extends Script {
  title: string;
  origin: string;
  label?: string;
}

export function exportButtons(current: () => Script, feedback: HTMLElement) {
  const download = button(strings.download, () => {
    const { filename, code } = current();
    const file = new Blob([code], { type: "text/x-python;charset=utf-8" });
    const url = URL.createObjectURL(file);
    const anchor = element("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, "button button-small");
  const copy = button(strings.copy, async () => {
    try {
      await navigator.clipboard.writeText(current().code);
      feedback.textContent = strings.copied;
    } catch {
      feedback.textContent = strings.copyFailed;
    }
  }, "button button-small");
  return [download, copy];
}
