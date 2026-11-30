export type TradeoffDirection = "up" | "down" | "risk" | "none";

/** Tags that end in "_up" but do not describe something rising. */
const NOT_DIRECTIONAL = new Set(["cash_tied_up", "cash_tied_up_small", "less_cash_tied_up"]);

/**
 * Which arrow a trade-off tag gets. Direction describes movement, never good or bad, so the
 * tag colour stays neutral (DESIGN_SYSTEM.md §29): "margin_up" and "profit_down" are both
 * just things that happen.
 */
export function tradeoffDirection(tag: string): TradeoffDirection {
  if (NOT_DIRECTIONAL.has(tag)) return "none";
  if (tag.includes("risk")) return "risk";
  if (/(^|_)up(_|$)/.test(tag)) return "up";
  if (/(^|_)down(_|$)/.test(tag)) return "down";
  return "none";
}
