import { serve } from "@hono/node-server";
import { createApp } from "./app";
import { openDb } from "./db";
import { migrate } from "./migrate";

/**
 * Environment:
 *   DATABASE_URL      Postgres connection string. Unset: a local PGlite folder (no install needed).
 *   PORT              default 8787
 *   ALLOWED_ORIGINS   comma-separated browser origins allowed to upload
 *                     (default http://localhost:5173)
 *   ADMIN_TOKEN       enables GET /v1/analytics for this bearer token. Unset: endpoint off.
 */
const db = await openDb();
const applied = await migrate(db);
if (applied.length > 0) console.log(`migrations applied: ${applied.join(", ")}`);

const app = createApp({
  db,
  allowedOrigins: (process.env.ALLOWED_ORIGINS ?? "http://localhost:5173")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
  adminToken: process.env.ADMIN_TOKEN || undefined,
});

const port = Number(process.env.PORT ?? 8787);
serve({ fetch: app.fetch, port }, () => {
  console.log(
    `run database API on http://localhost:${port} (${process.env.DATABASE_URL ? "Postgres" : "local PGlite"})`,
  );
});
