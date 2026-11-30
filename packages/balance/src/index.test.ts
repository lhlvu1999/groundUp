import { describe, expect, it } from "vitest";
import { ENGINE_VERSION } from "@groundup/engine";
import { BALANCE_TARGET_ENGINE_VERSION } from "./index";

describe("balance package", () => {
  it("targets the engine version it is built against", () => {
    expect(BALANCE_TARGET_ENGINE_VERSION).toBe(ENGINE_VERSION);
  });
});
