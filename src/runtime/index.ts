import type { Result, Runtime, RuntimeUnavailable } from "./contract.ts";
import { createHost } from "./host.ts";

export * from "./contract.ts";

export function createRuntime(): Result<Runtime, RuntimeUnavailable> {
  if (globalThis.crossOriginIsolated !== true || typeof SharedArrayBuffer !== "function") {
    return { ok: false, error: "not-isolated" };
  }
  if (typeof Worker !== "function" || typeof WebAssembly !== "object") {
    return { ok: false, error: "unsupported-browser" };
  }
  return { ok: true, value: createHost() };
}
