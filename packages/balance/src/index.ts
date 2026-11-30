/**
 * Balance harness: runs thousands of seeded games with scripted strategies
 * (do-nothing, always-cheap, always-growth, random, balanced) and reports outcomes.
 * See ENGINE_SPEC.md §9.3 and STAGE0_PLAN.md M3.
 *
 * M0: skeleton only. Verifies the workspace wiring to the engine.
 */
import { ENGINE_VERSION } from "@groundup/engine";

export const BALANCE_TARGET_ENGINE_VERSION = ENGINE_VERSION;
