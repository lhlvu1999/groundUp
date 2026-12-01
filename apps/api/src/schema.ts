import { z } from "zod";

/** The businesses the server knows how to replay (keep in step with verify.ts). */
const businessType = z.enum(["coffee_shop", "online_store"]);
import { EXPORT_FORMAT, EXPORT_FORMAT_VERSION } from "@groundup/metrics";

/**
 * What the server accepts. Everything is bounded: a public endpoint must not store unbounded
 * text or arrays. Error messages name the field, never echo the value.
 */

export const LIMITS = {
  weeks: 200,
  decisions: 500,
  logEntries: 2000,
  bodyBytes: 1_000_000,
} as const;

const id = z.string().min(1).max(80);
const direction = z.enum(["down", "flat", "up"]);
const money = z.number().int().min(-1e12).max(1e12);

/** A finding the player was shown: which rule and how high a priority. Never any wording. */
const findingSchema = z.object({
  id: z.string().regex(/^[a-z_]{1,40}$/),
  severity: z.enum(["high", "medium", "low"]),
});

export const weekSchema = z.object({
  week: z.number().int().min(1).max(LIMITS.weeks),
  cash: money,
  customers: z.number().int().min(0).max(1e9),
  revenue: money,
  profit: money,
  health: z.number().int().min(0).max(100).nullable(),
  /** What the findings rules showed at the end of this week (absent in older exports). */
  findings: z.array(findingSchema).max(10).optional(),
});

export const decisionSchema = z.object({
  week: z.number().int().min(1).max(LIMITS.weeks),
  event: id,
  option: id,
  automatic: z.boolean(),
  predictedProfit: direction.nullable(),
  predictedCustomers: direction.nullable(),
  actualProfit: direction.nullable(),
  actualCustomers: direction.nullable(),
  verdict: z.enum(["as_expected", "partly", "different"]).nullable(),
  reflection: z.string().max(40).nullable(),
});

const logEntrySchema = z.object({
  t: z.string().datetime(),
  name: z.string().min(1).max(60),
  session: z.string().max(80).optional(),
  run: z.string().max(60).optional(),
  data: z
    .record(z.string(), z.unknown())
    .refine((d) => JSON.stringify(d).length <= 500, "data is too large")
    .optional(),
});

const recordSchema = z
  .object({
    engineVersion: z.string().max(40),
    modelHash: z.string().max(40).optional(),
    seed: z.string().max(80),
    initial: z
      .object({
        businessName: z.string().max(80),
        businessType: businessType.optional(),
        locationId: id,
        startingCash: money,
      })
      .passthrough(),
    decisions: z
      .array(z.array(z.object({ eventInstanceId: id, optionId: id }).passthrough()).max(50))
      .max(LIMITS.weeks),
  })
  .passthrough();

const exportSchema = z.object({
  format: z.literal(EXPORT_FORMAT),
  formatVersion: z.literal(EXPORT_FORMAT_VERSION),
  exportedAt: z.string().datetime(),
  participant: z.string().max(40),
  versions: z.object({
    engine: z.string().max(40),
    content: z.string().max(40),
    model: z.string().max(40).optional(),
  }),
  run: z
    .object({
      seed: z.string().max(80),
      startedAt: z.string().datetime(),
      status: z.enum(["running", "bankrupt", "complete"]),
      weeksPlayed: z.number().int().min(0).max(LIMITS.weeks),
      runLengthWeeks: z.number().int().min(1).max(LIMITS.weeks),
      location: id,
      startingCash: money,
    })
    .nullable(),
  weeks: z.array(weekSchema).max(LIMITS.weeks),
  decisions: z.array(decisionSchema).max(LIMITS.decisions),
  record: recordSchema.nullable(),
  log: z.array(logEntrySchema).max(LIMITS.logEntries),
});

const base = {
  clientRunId: z.string().uuid(),
  consentVersion: z.string().min(1).max(40),
};

export const submissionSchema = z.discriminatedUnion("mode", [
  z.object({ ...base, mode: z.literal("simulation"), export: exportSchema }),
  z.object({
    ...base,
    mode: z.literal("live"),
    live: z.object({
      category: z.string().regex(/^[a-z_]{1,40}$/),
      weeks: z.array(weekSchema).min(1).max(LIMITS.weeks),
      decisions: z.array(decisionSchema).max(LIMITS.decisions),
    }),
  }),
]);

export type Submission = z.infer<typeof submissionSchema>;
export type SimulationExport = z.infer<typeof exportSchema>;

/** "weeks.3.cash: Expected number" lines, with no values in them. */
export function describeIssues(error: z.ZodError): string[] {
  return error.issues.slice(0, 10).map((i) => `${i.path.join(".") || "body"}: ${i.message}`);
}
