declare module "@micropython/micropython-webassembly-pyscript" {
  export function loadMicroPython(options?: {
    url?: string;
    heapsize?: number;
  } & ({
    linebuffer: false;
    stdout: (byte: Uint8Array) => void;
    stderr: (byte: Uint8Array) => void;
  } | {
    linebuffer?: true;
    stdout?: (line: string) => void;
    stderr?: (line: string) => void;
  })): Promise<{
    FS: { writeFile(path: string, data: string): void };
    globals: { set(name: string, value: unknown): void };
    registerJsModule(name: string, module: object): void;
    runPython(code: string): unknown;
    _module: { HEAPU8: Uint8Array; _mp_sched_keyboard_interrupt(): void };
  }>;
}
