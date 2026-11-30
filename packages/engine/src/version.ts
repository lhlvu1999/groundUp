/** Runs are pinned to the engine version they started on (ENGINE_SPEC.md §3.3). */
export const ENGINE_VERSION = "0.2.0";

export class EngineVersionError extends Error {
  constructor(expected: string, actual: string) {
    super(`Engine version mismatch: this engine is ${expected}, the run is pinned to ${actual}`);
    this.name = "EngineVersionError";
  }
}
