import type { EventDefinition, ModelDefinition } from "@groundup/engine";
import type { HealthDimensionId, HealthReason } from "@groundup/metrics";
import type { TradeoffItem } from "../components/learning/TradeoffTag";
import { coffeeProfile } from "./business";
import type { BusinessProfile } from "./business";
import { tradeoffDirection } from "./tradeoff";

/** Turning content and engine output into the words and items the screens show. */

export function findDefinition(model: ModelDefinition, id: string): EventDefinition | undefined {
  return model.events.find((e) => e.id === id);
}

export function eventText(
  def: EventDefinition,
  business: BusinessProfile = coffeeProfile,
): { title: string; summary: string } {
  return { title: business.t(def.titleKey), summary: business.t(def.summaryKey) };
}

export interface OptionView {
  id: string;
  title: string;
  tradeoffs: TradeoffItem[];
  /** The option that applies if the player never decides. Stated openly, never as advice. */
  isDefault: boolean;
}

export function optionViews(
  def: EventDefinition,
  business: BusinessProfile = coffeeProfile,
): OptionView[] {
  return def.options.map((option) => ({
    id: option.id,
    title: business.t(option.labelKey),
    tradeoffs: option.tradeoffs.map((tag) => ({
      id: tag,
      label: business.t(`tradeoff.${tag}`),
      direction: tradeoffDirection(tag),
    })),
    isDefault: option.id === def.defaultOptionId,
  }));
}

export function optionTitle(
  def: EventDefinition,
  optionId: string,
  business: BusinessProfile = coffeeProfile,
): string {
  const option = def.options.find((o) => o.id === optionId);
  return option ? business.t(option.labelKey) : optionId;
}

export const dimensionName = (
  id: HealthDimensionId,
  business: BusinessProfile = coffeeProfile,
): string => business.t(`health.dimension.${id}`);

/** Whole numbers for percentages and minutes to one decimal, so the wording stays readable. */
function formatReasonValue(name: string, value: number): string {
  if (name === "coverWeeks") return value < 10 ? value.toFixed(1) : String(Math.round(value));
  if (name === "waitMinutes") return value.toFixed(1);
  return String(Math.round(Math.abs(value)));
}

export function healthReasonText(
  reason: HealthReason,
  business: BusinessProfile = coffeeProfile,
): string {
  const values = Object.fromEntries(
    Object.entries(reason.values).map(([name, value]) => [name, formatReasonValue(name, value)]),
  );
  return business.t(`health.${reason.key}`, values);
}

/** The week the event was raised, for display: events raised for index i belong to week i+1. */
export const weekLabel = (periodIndex: number): string => `Week ${periodIndex + 1}`;

/** Name ideas for the setup screen. */
export function suggestNames(siteId: string, business: BusinessProfile = coffeeProfile): string[] {
  return business.nameSuggestions(siteId);
}

export const STATUS_LABEL = {
  strong: "Strong",
  good: "Good",
  attention: "Needs attention",
  risk: "At risk",
} as const;

export const TREND_LABEL = {
  improving: "Improving",
  steady: "Steady",
  worsening: "Worsening",
} as const;
