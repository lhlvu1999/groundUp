/**
 * Derived metrics (gross margin, labor % of revenue, cash cover) and Business Health
 * scoring (PRODUCT_SPEC.md §8.2). Pure functions over Metric Store data.
 */

export const METRICS_VERSION = "0.1.0";

export {
  average,
  breakEvenCoverage,
  cashCoverWeeks,
  grossMargin,
  laborShare,
  metric,
  netMargin,
  sum,
  weeklyFixedCost,
} from "./derived";
export {
  CASH_CAP,
  DIMENSION_CAP,
  HEALTH_DIMENSIONS,
  HEALTH_REASON_KEYS,
  HEALTH_WEIGHTS,
  SETTLED_AFTER_PERIODS,
  TREND_THRESHOLD,
  computeHealth,
  interpolate,
  statusForScore,
} from "./health";
export type {
  DimensionHealth,
  HealthDimensionId,
  HealthReason,
  HealthReport,
  HealthStatus,
  HealthTrend,
} from "./health";

export {
  COMPLETION_TARGET,
  COMPLETION_WEEKS,
  EXPORT_FORMAT,
  EXPORT_FORMAT_VERSION,
  IDLE_GAP_MS,
  activeMinutes,
  isRunExport,
  renderSummary,
  summarizeExports,
  summarizeParticipant,
} from "./playtest";
export type {
  ExportedDecision,
  ExportedFinding,
  ExportedLogEntry,
  ExportedWeek,
  GroupSummary,
  ParticipantSummary,
  RunExport,
  Verdict,
} from "./playtest";
export { SHARE_CONSENT_VERSION, redactForSharing } from "./share";
export type { LiveSubmission, RunSubmission, SimulationSubmission } from "./share";
export {
  CASH_RUNWAY,
  CONFIDENCE_REASON_KEYS,
  FINDING_KEYS,
  HEURISTIC_IDS,
  LABOR_EFFICIENCY,
  LOST_SALES,
  MIN_WEEKS,
  UNPROFITABLE_GROWTH,
  WORKING_CAPITAL,
  confidenceFor,
  runHeuristics,
} from "./heuristics";
export type {
  ConfidenceLevel,
  Finding,
  FindingKind,
  FindingsReport,
  HeuristicId,
  Severity,
  SkippedCheck,
} from "./heuristics";
