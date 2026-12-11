import { createRuntime, type RunEvent, type RunOptions, type Runtime } from "../../src/runtime/index.ts";

declare global {
  interface Window {
    runtimeSmoke: {
      runtime: Runtime;
      runToExit(code: string, options?: RunOptions): Promise<RunEvent[]>;
    };
  }
}

const result = createRuntime();
if (!result.ok) throw new Error(result.error);
const runtime = result.value;

window.runtimeSmoke = {
  runtime,
  runToExit(code, options) {
    return new Promise((resolve) => {
      const events: RunEvent[] = [];
      const unsubscribe = runtime.on((event) => {
        events.push(event);
        if (event.kind === "exit") {
          unsubscribe();
          resolve(events);
        }
      });
      runtime.run(code, options);
    });
  },
};
