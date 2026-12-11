// Placeholder until the runtime packet lands: the signature is the contract.
import type { Result, Runtime, RuntimeUnavailable } from "./contract.ts";

export * from "./contract.ts";

export function createRuntime(): Result<Runtime, RuntimeUnavailable> {
  return { ok: false, error: "unsupported-browser" };
}
