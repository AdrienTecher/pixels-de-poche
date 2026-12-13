import { describe, expect, it } from "vitest";
import { readProgram } from "../../src/ui/open-file.ts";
import { strings } from "../../src/ui/strings.ts";

describe("local Python files", () => {
  it("reads UTF-8 with a BOM and normalizes line endings without touching indentation", async () => {
    const file = new File(["\uFEFFif True:\r\n    print('forêt')\r"], "maison.PY");
    expect(await readProgram(file)).toEqual({ code: "if True:\n    print('forêt')\n" });
  });

  it.each([
    [new File(["test"], "nom.py.txt"), strings.wrongFile],
    [new File(["\n   "], "vide.py"), strings.emptyFile],
    [new File(["x\0y"], "binaire.py"), strings.unreadableFile],
    [new File([new Uint8Array([0xff])], "encodage.py"), strings.unreadableFile],
    [new File([new Uint8Array(1_000_001)], "long.py"), strings.fileTooLarge],
  ] as const)("rejects $name with a useful message", async (file, message) => {
    expect(await readProgram(file)).toEqual({ error: message });
  });
});
