import { existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { pgliteDb } from "./db";

describe("the local database folder", () => {
  it("is created, parents included, so a fresh checkout can start the API with no setup", async () => {
    // `apps/api/.data` is ignored by git, so on a fresh clone neither it nor `pglite` exists.
    const dir = join(mkdtempSync(join(tmpdir(), "groundup-db-")), "does", "not", "exist", "pglite");
    expect(existsSync(dir)).toBe(false);
    const db = await pgliteDb(dir);
    try {
      expect((await db.query<{ one: number }>("SELECT 1 AS one")).rows[0]?.one).toBe(1);
      expect(existsSync(dir)).toBe(true);
    } finally {
      await db.close();
    }
  });

  it("keeps working when the folder is already there", async () => {
    const dir = join(mkdtempSync(join(tmpdir(), "groundup-db-")), "pglite");
    await (await pgliteDb(dir)).close();
    const again = await pgliteDb(dir);
    try {
      expect((await again.query<{ one: number }>("SELECT 1 AS one")).rows[0]?.one).toBe(1);
    } finally {
      await again.close();
    }
  });
});
