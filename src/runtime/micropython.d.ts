declare module "@micropython/micropython-webassembly-pyscript" {
  export function loadMicroPython(options: {
    url?: string;
    heapsize: number;
    linebuffer: true;
    stdout: (line: string) => void;
    stderr: (line: string) => void;
  }): Promise<{
    FS: { writeFile(path: string, data: string): void };
    registerJsModule(name: string, module: object): void;
    runPython(code: string): unknown;
    _module: { _stdoutBuffer: number[]; _stderrBuffer: number[] };
  }>;
}
