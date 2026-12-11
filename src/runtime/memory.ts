import { loadMicroPython } from "@micropython/micropython-webassembly-pyscript";

const MEMORY_LIMIT = 64 * 1024 * 1024;
export const memoryLimitError = new Error("Program memory limit reached");

type Instantiate = typeof WebAssembly.instantiate | typeof WebAssembly.instantiateStreaming;

export async function loadInterpreter(options: Parameters<typeof loadMicroPython>[0]) {
  let mp: Awaited<ReturnType<typeof loadMicroPython>> | undefined;
  let installed = false;

  // The loader constructs its own imports. Wrap only its allocator, before
  // Emscripten starts retrying failed allocations inside the interpreter.
  function bounded<T extends Instantiate>(instantiate: T): T {
    return new Proxy(instantiate, {
      apply(target, receiver: unknown, args: [unknown, WebAssembly.Imports?, ...unknown[]]) {
        const imports = args[1];
        const env = imports?.env;
        const resize = env?.emscripten_resize_heap;
        if (typeof env?.mp_js_ticks_ms === "function" && typeof resize === "function") {
          installed = true;
          const boundedResize = (size: number) => {
            // The pinned allocator rounds up to pages and can grow ahead by
            // 20% of the current heap. The limit itself is page-aligned.
            const current = mp?._module.HEAPU8.byteLength ?? 0;
            if ((size >>> 0) > MEMORY_LIMIT || current * 1.2 > MEMORY_LIMIT) throw memoryLimitError;
            return resize(size);
          };
          args[1] = { ...imports, env: { ...env, emscripten_resize_heap: boundedResize } };
        }
        return Reflect.apply(target, receiver, args);
      },
    });
  }

  const { instantiate, instantiateStreaming } = WebAssembly;
  WebAssembly.instantiate = bounded(instantiate);
  if (instantiateStreaming) WebAssembly.instantiateStreaming = bounded(instantiateStreaming);
  try {
    mp = await loadMicroPython(options);
    if (!installed) throw new Error("Could not install the interpreter memory limit");
    return mp;
  } finally {
    WebAssembly.instantiate = instantiate;
    if (instantiateStreaming) WebAssembly.instantiateStreaming = instantiateStreaming;
  }
}
