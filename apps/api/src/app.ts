import { timingSafeEqual } from "node:crypto";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { buildReport } from "./analytics";
import type { Db } from "./db";
import { LIMITS, describeIssues, submissionSchema } from "./schema";
import { deleteRun, saveRun } from "./store";
import type { ReportSource } from "./analytics";
import { BUSINESS_TYPES, RejectedRun } from "./verify";

export interface AppOptions {
  db: Db;
  /** Browser origins allowed to upload, such as "https://app.example.com". None: no browser can. */
  allowedOrigins?: string[];
  /** Bearer token for the analytics endpoint. Unset: the endpoint is off. */
  adminToken?: string;
  /** Uploads allowed per address per window. */
  rateLimit?: { max: number; windowMs: number };
  /** For tests. */
  now?: () => number;
}

const bearer = (header: string | undefined): string | null => {
  const match = /^Bearer\s+(\S+)$/i.exec(header ?? "");
  return match ? (match[1] ?? null) : null;
};

const sameSecret = (a: string, b: string): boolean => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

export function createApp(options: AppOptions): Hono {
  const { db, adminToken } = options;
  const limit = options.rateLimit ?? { max: 20, windowMs: 60 * 60 * 1000 };
  const now = options.now ?? Date.now;
  const hits = new Map<string, { start: number; count: number }>();

  const tooMany = (key: string): boolean => {
    const t = now();
    const entry = hits.get(key);
    if (!entry || t - entry.start >= limit.windowMs) {
      hits.set(key, { start: t, count: 1 });
      return false;
    }
    entry.count += 1;
    return entry.count > limit.max;
  };

  const app = new Hono();

  app.use(
    "*",
    cors({
      origin: (origin) => ((options.allowedOrigins ?? []).includes(origin) ? origin : null),
      allowMethods: ["POST", "DELETE", "GET", "OPTIONS"],
      allowHeaders: ["Content-Type", "Authorization"],
      maxAge: 600,
    }),
  );

  app.get("/health", (c) => c.json({ ok: true }));

  // A player shares a finished run. Always stored as source "player", whatever the body says.
  app.post("/v1/runs", async (c) => {
    const address =
      c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ||
      (c.env as { incoming?: { socket?: { remoteAddress?: string } } } | undefined)?.incoming
        ?.socket?.remoteAddress ||
      "unknown";
    if (tooMany(address)) return c.json({ error: "too_many_requests" }, 429);

    const declared = Number(c.req.header("content-length") ?? 0);
    if (declared > LIMITS.bodyBytes) return c.json({ error: "too_large" }, 413);
    const text = await c.req.text();
    if (text.length > LIMITS.bodyBytes) return c.json({ error: "too_large" }, 413);

    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      return c.json({ error: "invalid_json" }, 400);
    }
    const parsed = submissionSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: "invalid", issues: describeIssues(parsed.error) }, 400);
    }

    try {
      const saved = await saveRun(db, parsed.data, { source: "player" });
      if (saved.existed) return c.json({ id: saved.id, alreadyShared: true }, 200);
      return c.json({ id: saved.id, deleteToken: saved.deleteToken }, 201);
    } catch (error) {
      if (error instanceof RejectedRun) {
        return c.json({ error: "rejected", reason: error.reason }, 422);
      }
      throw error;
    }
  });

  // A player removes what they shared, using the token they were given.
  app.delete("/v1/runs/:id", async (c) => {
    const token = bearer(c.req.header("authorization"));
    if (!token) return c.json({ error: "not_found" }, 404);
    const deleted = await deleteRun(db, c.req.param("id"), token);
    return deleted ? c.body(null, 204) : c.json({ error: "not_found" }, 404);
  });

  // Aggregates only, for the team.
  app.get("/v1/analytics", async (c) => {
    if (!adminToken) return c.json({ error: "not_found" }, 404);
    const token = bearer(c.req.header("authorization"));
    if (!token || !sameSecret(token, adminToken)) return c.json({ error: "unauthorized" }, 401);
    const source = c.req.query("source");
    if (source !== undefined && !["player", "playtest", "synthetic", "all"].includes(source)) {
      return c.json({ error: "invalid_source" }, 400);
    }
    const business = c.req.query("business");
    if (business !== undefined && !BUSINESS_TYPES.some((t) => t === business)) {
      return c.json({ error: "invalid_business" }, 400);
    }
    return c.json(
      await buildReport(db, {
        ...(source ? { source: source as ReportSource } : {}),
        ...(business ? { business } : {}),
      }),
    );
  });

  app.onError((error, c) => {
    console.error("api error", error instanceof Error ? error.message : "unknown");
    return c.json({ error: "server_error" }, 500);
  });

  return app;
}
