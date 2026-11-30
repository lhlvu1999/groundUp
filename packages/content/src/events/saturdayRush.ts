import type { EventDefinition } from "@groundup/engine";

/**
 * Event 2 of 10 (STAGE0_PLAN.md §5). Teaches capacity and service quality.
 *
 * More likely when the shop is already busy (utilization modifier). The demand spike is a
 * world change; the options decide how the business responds.
 */
export const saturdayRush: EventDefinition = {
  id: "saturday_rush",
  version: 1,
  category: "operations",
  severity: "watch",
  titleKey: "event.saturday_rush.title",
  summaryKey: "event.saturday_rush.summary",
  preconditions: [{ stat: "periodIndex", op: ">=", value: 3 }],
  baseProbability: 0.15,
  modifiers: [{ when: { stat: "utilization", op: ">=", value: 0.8 }, multiplier: 2 }],
  cooldownPeriods: 4,
  maxOccurrences: 2,
  // Guaranteed once so every player meets the capacity concept; may recur by chance.
  guaranteedAt: 7,
  expiresAfter: 1,
  defaultOptionId: "do_nothing",
  onRaise: [
    { kind: "demand_mod", factor: { min: 1.12, max: 1.22 }, duration: 3, note: "rush.demand" },
  ],
  options: [
    {
      id: "add_shift",
      labelKey: "option.saturday_rush.add_shift",
      tradeoffs: ["capacity_up", "labor_cost_up"],
      effects: [
        { kind: "stat", target: "employees", mode: "add", value: 1, note: "staffing.hire" },
      ],
    },
    {
      id: "extend_hours",
      labelKey: "option.saturday_rush.extend_hours",
      tradeoffs: ["demand_up", "staff_strain"],
      effects: [
        { kind: "stat", target: "openHours", mode: "add", value: 8, note: "hours.extend" },
        {
          kind: "stat",
          target: "hoursPerEmployee",
          mode: "add",
          value: 4,
          note: "hours.staff_longer",
        },
        { kind: "stat", target: "morale", mode: "add", value: -2, note: "hours.morale" },
      ],
    },
    {
      id: "streamline_menu",
      labelKey: "option.saturday_rush.streamline_menu",
      tradeoffs: ["capacity_up", "menu_choice_down"],
      effects: [
        {
          kind: "stat",
          target: "throughput",
          mode: "multiply",
          value: 1.08,
          delay: 1,
          note: "menu.faster",
        },
        { kind: "stat", target: "loyalty", mode: "add", value: -1.5, note: "menu.fewer_choices" },
      ],
    },
    {
      id: "do_nothing",
      labelKey: "option.saturday_rush.do_nothing",
      tradeoffs: ["wait_times_up", "lost_sales_risk"],
      effects: [],
    },
  ],
};
