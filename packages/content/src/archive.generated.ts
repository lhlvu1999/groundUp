// Written by `pnpm models:release`. Do not edit by hand: a test checks each entry against its hash.
import type { BusinessType, ModelDefinition } from "@groundup/engine";

export const ARCHIVED_MODELS: readonly {
  business: BusinessType;
  hash: string;
  contentVersion: string;
  model: ModelDefinition;
}[] = [
  {
    "business": "coffee_shop",
    "hash": "m-04919e6893218a",
    "contentVersion": "0.4.0",
    "model": {
      "params": {
        "version": "coffee-shop-0.1.0",
        "runLengthWeeks": 12,
        "bankruptcyCashFloor": -200000,
        "reference": {
          "price": 500,
          "openHours": 70
        },
        "start": {
          "price": 500,
          "ingredientCost": 162,
          "employees": 3,
          "hoursPerEmployee": 30,
          "wage": 2050,
          "openHours": 70,
          "marketing": 15000,
          "otherFixed": 75000,
          "awareness": 4,
          "reputation": 50,
          "loyalty": 20,
          "morale": 70
        },
        "demand": {
          "priceSensitivity": 1.5,
          "marketingHalfSaturation": 20000,
          "marketingMaxLift": 0.25,
          "marketingAwarenessGain": 3.3,
          "womRate": 0.39,
          "marketFitSpread": 0.63,
          "awarenessDecay": 0.01,
          "reputationFloor": 0.7,
          "reputationSpan": 0.6,
          "loyaltyFloor": 0.7,
          "loyaltySpan": 0.36,
          "seasonality": [
            1.04,
            1.02,
            1,
            0.98,
            0.97,
            0.95,
            0.94,
            0.95,
            1,
            1.03,
            1.05,
            1.07
          ],
          "noiseSpread": 0.085
        },
        "capacity": {
          "customersPerStaffHour": 14,
          "moraleFloor": 0.69
        },
        "service": {
          "baseWaitMinutes": 2,
          "waitKnee": 0.6,
          "waitCoefficient": 30,
          "maxWaitMinutes": 20,
          "waitTolerance": 4,
          "waitPenaltyPerMinute": 6,
          "lostPenalty": 60,
          "complaintRate": 0.02,
          "lostComplaintRate": 0.05
        },
        "reputation": {
          "rate": 0.15,
          "serviceWeight": 0.7,
          "valueWeight": 0.3,
          "valueBase": 65,
          "valuePricePenalty": 100
        },
        "loyalty": {
          "rate": 0.045
        },
        "morale": {
          "rate": 0.2,
          "neutral": 70,
          "payWeight": 0.5,
          "workloadKnee": 0.9,
          "workloadWeight": 0.5
        },
        "finance": {
          "payrollTaxRate": 0.1
        },
        "events": {
          "maxNewPerPeriod": 2,
          "maxActive": 5
        },
        "meta": {
          "runLengthWeeks": {
            "source": "rule_of_thumb",
            "confidence": "high",
            "note": "Product decision (Stage 0)"
          },
          "bankruptcyCashFloor": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "Small overdraft allowed before the business fails"
          },
          "reference": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "Reference price and opening hours for demand scaling"
          },
          "start": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "Starting lever values for a typical small coffee shop"
          },
          "start.ingredientCost": {
            "source": "rule_of_thumb",
            "confidence": "medium",
            "note": "Matches the spec's worked example ($1.62 on a $5.00 drink, ~32% cost of goods)"
          },
          "start.wage": {
            "source": "benchmark",
            "confidence": "medium",
            "note": "Typical US barista wage; verify against current data"
          },
          "demand.priceSensitivity": {
            "source": "rule_of_thumb",
            "confidence": "low",
            "note": "Tuned in M3: below about 1.5 a price rise always pays at this margin, so pricing stops being a decision"
          },
          "demand": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "Demand shape: awareness ramp, reputation, seasonality, marketing"
          },
          "capacity": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "Throughput per staffed hour"
          },
          "service": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "Wait time and complaint response to utilization"
          },
          "reputation": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "How service quality and value move reputation"
          },
          "loyalty": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "How reputation builds repeat customers"
          },
          "morale": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "Pay and workload effects on morale"
          },
          "finance.payrollTaxRate": {
            "source": "rule_of_thumb",
            "confidence": "medium",
            "note": "Employer payroll costs on top of wages"
          },
          "finance": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "Payroll cost multiplier"
          },
          "events": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "Event pacing limits"
          }
        }
      },
      "locations": {
        "downtown": {
          "id": "downtown",
          "name": "Downtown",
          "basePotentialCustomers": 2400,
          "monthlyRent": 520000,
          "growthPerWeek": 0.004,
          "priceSensitivity": 1,
          "capacityFactor": 1,
          "ratings": {
            "traffic": 5,
            "rent": 5,
            "competition": 4,
            "growth": 5
          }
        },
        "residential": {
          "id": "residential",
          "name": "Residential",
          "basePotentialCustomers": 1200,
          "monthlyRent": 220000,
          "growthPerWeek": 0.002,
          "priceSensitivity": 0.9,
          "capacityFactor": 0.7,
          "ratings": {
            "traffic": 3,
            "rent": 2,
            "competition": 2,
            "growth": 3
          }
        },
        "university": {
          "id": "university",
          "name": "University",
          "basePotentialCustomers": 1900,
          "monthlyRent": 320000,
          "growthPerWeek": 0.003,
          "priceSensitivity": 1.2,
          "capacityFactor": 0.95,
          "ratings": {
            "traffic": 5,
            "rent": 3,
            "competition": 4,
            "growth": 4
          }
        }
      },
      "events": [
        {
          "id": "supplier_price_increase",
          "version": 1,
          "category": "supplier",
          "severity": "important",
          "titleKey": "event.supplier_price_increase.title",
          "summaryKey": "event.supplier_price_increase.summary",
          "preconditions": [
            {
              "stat": "periodIndex",
              "op": ">=",
              "value": 1
            }
          ],
          "baseProbability": 0,
          "modifiers": [],
          "cooldownPeriods": 0,
          "maxOccurrences": 1,
          "guaranteedAt": 2,
          "expiresAfter": 2,
          "defaultOptionId": "keep_price",
          "onRaise": [
            {
              "kind": "stat",
              "target": "ingredientCost",
              "mode": "multiply",
              "value": 1.11,
              "note": "supplier.cost_up"
            }
          ],
          "options": [
            {
              "id": "keep_price",
              "labelKey": "option.supplier_price_increase.keep_price",
              "tradeoffs": [
                "profit_down",
                "customers_unchanged"
              ],
              "effects": []
            },
            {
              "id": "raise_price",
              "labelKey": "option.supplier_price_increase.raise_price",
              "tradeoffs": [
                "margin_up",
                "demand_risk"
              ],
              "effects": [
                {
                  "kind": "stat",
                  "target": "price",
                  "mode": "multiply",
                  "value": 1.06,
                  "note": "pricing.raise"
                }
              ]
            },
            {
              "id": "switch_supplier",
              "labelKey": "option.supplier_price_increase.switch_supplier",
              "tradeoffs": [
                "cost_down_later",
                "quality_risk"
              ],
              "effects": [
                {
                  "kind": "stat",
                  "target": "ingredientCost",
                  "mode": "multiply",
                  "value": {
                    "min": 0.86,
                    "max": 0.96
                  },
                  "delay": 2,
                  "note": "supplier.switch_savings"
                },
                {
                  "kind": "stat",
                  "target": "reputation",
                  "mode": "add",
                  "value": {
                    "min": -4,
                    "max": 1
                  },
                  "delay": 3,
                  "note": "supplier.quality_risk"
                }
              ]
            },
            {
              "id": "reduce_portion",
              "labelKey": "option.supplier_price_increase.reduce_portion",
              "tradeoffs": [
                "cost_down_now",
                "customer_sentiment_risk"
              ],
              "effects": [
                {
                  "kind": "stat",
                  "target": "ingredientCost",
                  "mode": "multiply",
                  "value": 0.9,
                  "note": "portion.smaller"
                },
                {
                  "kind": "stat",
                  "target": "reputation",
                  "mode": "add",
                  "value": {
                    "min": -3,
                    "max": -1
                  },
                  "note": "portion.complaints"
                },
                {
                  "kind": "stat",
                  "target": "loyalty",
                  "mode": "add",
                  "value": -1.5,
                  "note": "portion.loyalty"
                }
              ]
            }
          ]
        },
        {
          "id": "saturday_rush",
          "version": 1,
          "category": "operations",
          "severity": "watch",
          "titleKey": "event.saturday_rush.title",
          "summaryKey": "event.saturday_rush.summary",
          "preconditions": [
            {
              "stat": "periodIndex",
              "op": ">=",
              "value": 3
            }
          ],
          "baseProbability": 0.15,
          "modifiers": [
            {
              "when": {
                "stat": "utilization",
                "op": ">=",
                "value": 0.8
              },
              "multiplier": 2
            }
          ],
          "cooldownPeriods": 4,
          "maxOccurrences": 2,
          "guaranteedAt": 7,
          "expiresAfter": 1,
          "defaultOptionId": "do_nothing",
          "onRaise": [
            {
              "kind": "demand_mod",
              "factor": {
                "min": 1.12,
                "max": 1.22
              },
              "duration": 3,
              "note": "rush.demand"
            }
          ],
          "options": [
            {
              "id": "add_shift",
              "labelKey": "option.saturday_rush.add_shift",
              "tradeoffs": [
                "capacity_up",
                "labor_cost_up"
              ],
              "effects": [
                {
                  "kind": "stat",
                  "target": "employees",
                  "mode": "add",
                  "value": 1,
                  "note": "staffing.hire"
                }
              ]
            },
            {
              "id": "extend_hours",
              "labelKey": "option.saturday_rush.extend_hours",
              "tradeoffs": [
                "demand_up",
                "staff_strain"
              ],
              "effects": [
                {
                  "kind": "stat",
                  "target": "openHours",
                  "mode": "add",
                  "value": 8,
                  "note": "hours.extend"
                },
                {
                  "kind": "stat",
                  "target": "hoursPerEmployee",
                  "mode": "add",
                  "value": 4,
                  "note": "hours.staff_longer"
                },
                {
                  "kind": "stat",
                  "target": "morale",
                  "mode": "add",
                  "value": -2,
                  "note": "hours.morale"
                }
              ]
            },
            {
              "id": "streamline_menu",
              "labelKey": "option.saturday_rush.streamline_menu",
              "tradeoffs": [
                "capacity_up",
                "menu_choice_down"
              ],
              "effects": [
                {
                  "kind": "stat",
                  "target": "throughput",
                  "mode": "multiply",
                  "value": 1.08,
                  "delay": 1,
                  "note": "menu.faster"
                },
                {
                  "kind": "stat",
                  "target": "loyalty",
                  "mode": "add",
                  "value": -1.5,
                  "note": "menu.fewer_choices"
                }
              ]
            },
            {
              "id": "do_nothing",
              "labelKey": "option.saturday_rush.do_nothing",
              "tradeoffs": [
                "wait_times_up",
                "lost_sales_risk"
              ],
              "effects": []
            }
          ]
        },
        {
          "id": "barista_raise",
          "version": 1,
          "category": "employee",
          "severity": "watch",
          "titleKey": "event.barista_raise.title",
          "summaryKey": "event.barista_raise.summary",
          "preconditions": [
            {
              "stat": "periodIndex",
              "op": ">=",
              "value": 3
            }
          ],
          "baseProbability": 0.1,
          "modifiers": [
            {
              "when": {
                "stat": "utilization",
                "op": ">=",
                "value": 0.9
              },
              "multiplier": 2.5
            },
            {
              "when": {
                "stat": "morale",
                "op": "<=",
                "value": 55
              },
              "multiplier": 2
            }
          ],
          "cooldownPeriods": 0,
          "maxOccurrences": 1,
          "expiresAfter": 2,
          "defaultOptionId": "decline",
          "options": [
            {
              "id": "grant",
              "labelKey": "option.barista_raise.grant",
              "tradeoffs": [
                "labor_cost_up",
                "morale_up"
              ],
              "effects": [
                {
                  "kind": "stat",
                  "target": "wage",
                  "mode": "multiply",
                  "value": 1.08,
                  "note": "pay.raise_full"
                },
                {
                  "kind": "stat",
                  "target": "morale",
                  "mode": "add",
                  "value": {
                    "min": 4,
                    "max": 6
                  },
                  "note": "pay.morale_boost"
                }
              ]
            },
            {
              "id": "partial",
              "labelKey": "option.barista_raise.partial",
              "tradeoffs": [
                "labor_cost_up_small",
                "morale_slightly_up"
              ],
              "effects": [
                {
                  "kind": "stat",
                  "target": "wage",
                  "mode": "multiply",
                  "value": 1.04,
                  "note": "pay.raise_partial"
                },
                {
                  "kind": "stat",
                  "target": "morale",
                  "mode": "add",
                  "value": {
                    "min": 1,
                    "max": 2
                  },
                  "note": "pay.morale_small"
                }
              ]
            },
            {
              "id": "decline",
              "labelKey": "option.barista_raise.decline",
              "tradeoffs": [
                "labor_cost_flat",
                "morale_down",
                "turnover_risk"
              ],
              "effects": [
                {
                  "kind": "stat",
                  "target": "morale",
                  "mode": "add",
                  "value": {
                    "min": -5,
                    "max": -3
                  },
                  "note": "pay.morale_hit"
                },
                {
                  "kind": "stat",
                  "target": "employees",
                  "mode": "add",
                  "value": {
                    "min": -1,
                    "max": 0
                  },
                  "note": "pay.turnover",
                  "delay": 2
                }
              ]
            },
            {
              "id": "schedule_perks",
              "labelKey": "option.barista_raise.schedule_perks",
              "tradeoffs": [
                "morale_up",
                "flexibility_cost"
              ],
              "effects": [
                {
                  "kind": "stat",
                  "target": "morale",
                  "mode": "add",
                  "value": {
                    "min": 2,
                    "max": 3
                  },
                  "note": "pay.morale_perks"
                },
                {
                  "kind": "stat",
                  "target": "throughput",
                  "mode": "multiply",
                  "value": 0.98,
                  "note": "pay.flexible_schedules"
                }
              ]
            }
          ]
        },
        {
          "id": "competitor_promo",
          "version": 1,
          "category": "market",
          "severity": "important",
          "titleKey": "event.competitor_promo.title",
          "summaryKey": "event.competitor_promo.summary",
          "preconditions": [
            {
              "stat": "periodIndex",
              "op": ">=",
              "value": 4
            }
          ],
          "baseProbability": 0.1,
          "modifiers": [
            {
              "when": {
                "stat": "reputation",
                "op": "<=",
                "value": 45
              },
              "multiplier": 1.5
            }
          ],
          "cooldownPeriods": 0,
          "maxOccurrences": 1,
          "expiresAfter": 1,
          "defaultOptionId": "ignore",
          "onRaise": [
            {
              "kind": "demand_mod",
              "factor": {
                "min": 0.88,
                "max": 0.95
              },
              "duration": 6,
              "note": "competitor.promo"
            }
          ],
          "options": [
            {
              "id": "match_price",
              "labelKey": "option.competitor_promo.match_price",
              "tradeoffs": [
                "customers_protected",
                "margin_down"
              ],
              "effects": [
                {
                  "kind": "stat",
                  "target": "price",
                  "mode": "multiply",
                  "value": 0.9,
                  "note": "pricing.match_competitor"
                }
              ]
            },
            {
              "id": "loyalty_offer",
              "labelKey": "option.competitor_promo.loyalty_offer",
              "tradeoffs": [
                "loyalty_up",
                "upfront_cost"
              ],
              "effects": [
                {
                  "kind": "expense",
                  "amount": 25000,
                  "note": "offer.cost"
                },
                {
                  "kind": "stat",
                  "target": "loyalty",
                  "mode": "add",
                  "value": {
                    "min": 4,
                    "max": 7
                  },
                  "note": "offer.loyalty",
                  "delay": 1
                }
              ]
            },
            {
              "id": "differentiate_quality",
              "labelKey": "option.competitor_promo.differentiate_quality",
              "tradeoffs": [
                "reputation_up",
                "cost_up",
                "price_up_slightly"
              ],
              "effects": [
                {
                  "kind": "stat",
                  "target": "ingredientCost",
                  "mode": "multiply",
                  "value": 1.06,
                  "note": "quality.better_beans"
                },
                {
                  "kind": "stat",
                  "target": "price",
                  "mode": "multiply",
                  "value": 1.03,
                  "note": "pricing.premium"
                },
                {
                  "kind": "stat",
                  "target": "reputation",
                  "mode": "add",
                  "value": {
                    "min": 2,
                    "max": 4
                  },
                  "note": "quality.reputation",
                  "delay": 2
                }
              ]
            },
            {
              "id": "ignore",
              "labelKey": "option.competitor_promo.ignore",
              "tradeoffs": [
                "traffic_down",
                "margin_kept"
              ],
              "effects": []
            }
          ]
        },
        {
          "id": "catering_order",
          "version": 1,
          "category": "opportunity",
          "severity": "watch",
          "titleKey": "event.catering_order.title",
          "summaryKey": "event.catering_order.summary",
          "preconditions": [
            {
              "stat": "periodIndex",
              "op": ">=",
              "value": 3
            }
          ],
          "baseProbability": 0,
          "modifiers": [],
          "cooldownPeriods": 0,
          "maxOccurrences": 1,
          "guaranteedAt": 4,
          "expiresAfter": 1,
          "defaultOptionId": "decline",
          "options": [
            {
              "id": "accept_full",
              "labelKey": "option.catering_order.accept_full",
              "tradeoffs": [
                "profit_up",
                "cash_tied_up",
                "team_strain"
              ],
              "effects": [
                {
                  "kind": "sale",
                  "revenue": {
                    "min": 910000,
                    "max": 1020000
                  },
                  "note": "catering.full_order",
                  "cost": {
                    "min": 550000,
                    "max": 600000
                  },
                  "cashDelay": 4
                },
                {
                  "kind": "stat",
                  "target": "morale",
                  "mode": "add",
                  "value": {
                    "min": -2,
                    "max": -1
                  },
                  "note": "catering.team_strain"
                }
              ]
            },
            {
              "id": "accept_with_deposit",
              "labelKey": "option.catering_order.accept_with_deposit",
              "tradeoffs": [
                "profit_up_smaller",
                "less_cash_tied_up",
                "team_strain_small"
              ],
              "effects": [
                {
                  "kind": "sale",
                  "revenue": 300000,
                  "note": "catering.deposit",
                  "cost": 210000
                },
                {
                  "kind": "sale",
                  "revenue": 300000,
                  "note": "catering.balance",
                  "cost": 180000,
                  "cashDelay": 4
                },
                {
                  "kind": "stat",
                  "target": "morale",
                  "mode": "add",
                  "value": -1,
                  "note": "catering.team_strain_small"
                }
              ]
            },
            {
              "id": "partial",
              "labelKey": "option.catering_order.partial",
              "tradeoffs": [
                "profit_up_small",
                "cash_tied_up_small"
              ],
              "effects": [
                {
                  "kind": "sale",
                  "revenue": {
                    "min": 455000,
                    "max": 510000
                  },
                  "note": "catering.partial_order",
                  "cost": {
                    "min": 275000,
                    "max": 300000
                  },
                  "cashDelay": 4
                }
              ]
            },
            {
              "id": "decline",
              "labelKey": "option.catering_order.decline",
              "tradeoffs": [
                "no_risk",
                "opportunity_missed"
              ],
              "effects": []
            }
          ]
        },
        {
          "id": "espresso_breakdown",
          "version": 1,
          "category": "operations",
          "severity": "important",
          "titleKey": "event.espresso_breakdown.title",
          "summaryKey": "event.espresso_breakdown.summary",
          "preconditions": [
            {
              "stat": "periodIndex",
              "op": ">=",
              "value": 3
            }
          ],
          "baseProbability": 0.06,
          "modifiers": [
            {
              "when": {
                "stat": "periodIndex",
                "op": ">=",
                "value": 8
              },
              "multiplier": 2
            }
          ],
          "cooldownPeriods": 0,
          "maxOccurrences": 1,
          "expiresAfter": 1,
          "defaultOptionId": "limited_menu",
          "options": [
            {
              "id": "repair_now",
              "labelKey": "option.espresso_breakdown.repair_now",
              "tradeoffs": [
                "cost_now",
                "short_disruption"
              ],
              "effects": [
                {
                  "kind": "expense",
                  "amount": {
                    "min": 120000,
                    "max": 185000
                  },
                  "note": "repair.paid"
                },
                {
                  "kind": "demand_mod",
                  "factor": {
                    "min": 0.92,
                    "max": 0.97
                  },
                  "duration": 1,
                  "note": "repair.downtime"
                }
              ]
            },
            {
              "id": "rent_machine",
              "labelKey": "option.espresso_breakdown.rent_machine",
              "tradeoffs": [
                "low_upfront",
                "ongoing_cost"
              ],
              "effects": [
                {
                  "kind": "expense",
                  "amount": 33000,
                  "note": "rental.setup"
                },
                {
                  "kind": "stat",
                  "target": "otherFixed",
                  "mode": "add",
                  "value": 10000,
                  "note": "rental.weekly"
                },
                {
                  "kind": "demand_mod",
                  "factor": {
                    "min": 0.95,
                    "max": 0.99
                  },
                  "duration": 1,
                  "note": "rental.downtime"
                }
              ]
            },
            {
              "id": "buy_new_financed",
              "labelKey": "option.espresso_breakdown.buy_new_financed",
              "tradeoffs": [
                "better_equipment",
                "ongoing_cost",
                "debt"
              ],
              "effects": [
                {
                  "kind": "expense",
                  "amount": 53000,
                  "note": "machine.down_payment"
                },
                {
                  "kind": "stat",
                  "target": "otherFixed",
                  "mode": "add",
                  "value": 12000,
                  "note": "machine.loan_payments"
                },
                {
                  "kind": "stat",
                  "target": "throughput",
                  "mode": "multiply",
                  "value": 1.04,
                  "note": "machine.faster",
                  "delay": 1
                },
                {
                  "kind": "demand_mod",
                  "factor": {
                    "min": 0.92,
                    "max": 0.97
                  },
                  "duration": 1,
                  "note": "machine.downtime"
                }
              ]
            },
            {
              "id": "limited_menu",
              "labelKey": "option.espresso_breakdown.limited_menu",
              "tradeoffs": [
                "sales_down",
                "cheaper_repair_later"
              ],
              "effects": [
                {
                  "kind": "demand_mod",
                  "factor": {
                    "min": 0.86,
                    "max": 0.93
                  },
                  "duration": 3,
                  "note": "limited.sales_drop"
                },
                {
                  "kind": "expense",
                  "amount": {
                    "min": 95000,
                    "max": 130000
                  },
                  "note": "limited.repair_later",
                  "delay": 3
                }
              ]
            }
          ]
        },
        {
          "id": "cold_snap",
          "version": 1,
          "category": "seasonal",
          "severity": "info",
          "titleKey": "event.cold_snap.title",
          "summaryKey": "event.cold_snap.summary",
          "preconditions": [
            {
              "stat": "periodIndex",
              "op": ">=",
              "value": 2
            }
          ],
          "baseProbability": 0.1,
          "modifiers": [],
          "cooldownPeriods": 0,
          "maxOccurrences": 1,
          "expiresAfter": 1,
          "defaultOptionId": "do_nothing",
          "onRaise": [
            {
              "kind": "demand_mod",
              "factor": {
                "min": 0.92,
                "max": 0.98
              },
              "duration": 3,
              "note": "weather.fewer_walk_ins"
            }
          ],
          "options": [
            {
              "id": "promote_hot_drinks",
              "labelKey": "option.cold_snap.promote_hot_drinks",
              "tradeoffs": [
                "traffic_recovers",
                "upfront_cost"
              ],
              "effects": [
                {
                  "kind": "expense",
                  "amount": 20000,
                  "note": "promo.hot_drinks_cost"
                },
                {
                  "kind": "demand_mod",
                  "factor": {
                    "min": 1.04,
                    "max": 1.09
                  },
                  "duration": 3,
                  "note": "promo.hot_drinks_demand"
                }
              ]
            },
            {
              "id": "warm_up_the_shop",
              "labelKey": "option.cold_snap.warm_up_the_shop",
              "tradeoffs": [
                "reputation_up_later",
                "upfront_cost"
              ],
              "effects": [
                {
                  "kind": "expense",
                  "amount": 30000,
                  "note": "comfort.heaters_cost"
                },
                {
                  "kind": "stat",
                  "target": "reputation",
                  "mode": "add",
                  "value": {
                    "min": 1,
                    "max": 3
                  },
                  "note": "comfort.reputation",
                  "delay": 1
                }
              ]
            },
            {
              "id": "do_nothing",
              "labelKey": "option.cold_snap.do_nothing",
              "tradeoffs": [
                "traffic_down",
                "no_cost"
              ],
              "effects": []
            }
          ]
        },
        {
          "id": "viral_review",
          "version": 1,
          "category": "customer",
          "severity": "important",
          "titleKey": "event.viral_review.title",
          "summaryKey": "event.viral_review.summary",
          "preconditions": [
            {
              "stat": "periodIndex",
              "op": ">=",
              "value": 3
            }
          ],
          "baseProbability": 0.06,
          "modifiers": [
            {
              "when": {
                "stat": "waitMinutes",
                "op": ">=",
                "value": 5
              },
              "multiplier": 4
            }
          ],
          "cooldownPeriods": 0,
          "maxOccurrences": 1,
          "expiresAfter": 1,
          "defaultOptionId": "ignore",
          "onRaise": [
            {
              "kind": "stat",
              "target": "reputation",
              "mode": "add",
              "value": {
                "min": -8,
                "max": -4
              },
              "note": "review.reputation_hit"
            },
            {
              "kind": "demand_mod",
              "factor": {
                "min": 0.93,
                "max": 0.97
              },
              "duration": 2,
              "note": "review.fewer_new_customers"
            }
          ],
          "options": [
            {
              "id": "respond_publicly",
              "labelKey": "option.viral_review.respond_publicly",
              "tradeoffs": [
                "reputation_recovers",
                "staff_time",
                "slow"
              ],
              "effects": [
                {
                  "kind": "expense",
                  "amount": 4500,
                  "note": "review.reply_staff_time"
                },
                {
                  "kind": "stat",
                  "target": "reputation",
                  "mode": "add",
                  "value": {
                    "min": 2,
                    "max": 4
                  },
                  "note": "review.public_reply",
                  "delay": 1
                },
                {
                  "kind": "stat",
                  "target": "loyalty",
                  "mode": "add",
                  "value": 1,
                  "note": "review.public_reply_loyalty",
                  "delay": 1
                }
              ]
            },
            {
              "id": "offer_promotion",
              "labelKey": "option.viral_review.offer_promotion",
              "tradeoffs": [
                "reputation_recovers",
                "upfront_cost",
                "traffic_up_briefly"
              ],
              "effects": [
                {
                  "kind": "expense",
                  "amount": 18000,
                  "note": "review.promotion_cost"
                },
                {
                  "kind": "stat",
                  "target": "reputation",
                  "mode": "add",
                  "value": {
                    "min": 3,
                    "max": 5
                  },
                  "note": "review.promotion_goodwill",
                  "delay": 1
                },
                {
                  "kind": "demand_mod",
                  "factor": {
                    "min": 1.03,
                    "max": 1.07
                  },
                  "duration": 2,
                  "note": "review.promotion_traffic"
                }
              ]
            },
            {
              "id": "improve_service",
              "labelKey": "option.viral_review.improve_service",
              "tradeoffs": [
                "capacity_up_later",
                "upfront_cost",
                "reputation_recovers"
              ],
              "effects": [
                {
                  "kind": "expense",
                  "amount": 55000,
                  "note": "review.training_cost"
                },
                {
                  "kind": "stat",
                  "target": "throughput",
                  "mode": "multiply",
                  "value": 1.05,
                  "note": "review.faster_service",
                  "delay": 2
                },
                {
                  "kind": "stat",
                  "target": "reputation",
                  "mode": "add",
                  "value": {
                    "min": 2,
                    "max": 4
                  },
                  "note": "review.service_reputation",
                  "delay": 2
                }
              ]
            },
            {
              "id": "ignore",
              "labelKey": "option.viral_review.ignore",
              "tradeoffs": [
                "no_cost",
                "reputation_stays_low"
              ],
              "effects": []
            }
          ]
        },
        {
          "id": "slow_week_payroll",
          "version": 1,
          "category": "finance",
          "severity": "important",
          "titleKey": "event.slow_week_payroll.title",
          "summaryKey": "event.slow_week_payroll.summary",
          "preconditions": [
            {
              "stat": "periodIndex",
              "op": ">=",
              "value": 5
            }
          ],
          "baseProbability": 0.1,
          "modifiers": [
            {
              "when": {
                "stat": "cash",
                "op": "<=",
                "value": 1500000
              },
              "multiplier": 2.5
            }
          ],
          "cooldownPeriods": 0,
          "maxOccurrences": 1,
          "guaranteedAt": 9,
          "expiresAfter": 1,
          "defaultOptionId": "wait_it_out",
          "onRaise": [
            {
              "kind": "demand_mod",
              "factor": {
                "min": 0.8,
                "max": 0.9
              },
              "duration": 2,
              "note": "slow.fewer_customers"
            }
          ],
          "options": [
            {
              "id": "cut_hours",
              "labelKey": "option.slow_week_payroll.cut_hours",
              "tradeoffs": [
                "labor_cost_down",
                "capacity_down",
                "morale_down"
              ],
              "effects": [
                {
                  "kind": "stat",
                  "target": "hoursPerEmployee",
                  "mode": "add",
                  "value": -4,
                  "note": "hours.cut"
                },
                {
                  "kind": "stat",
                  "target": "morale",
                  "mode": "add",
                  "value": {
                    "min": -4,
                    "max": -2
                  },
                  "note": "hours.morale_hit"
                }
              ]
            },
            {
              "id": "delay_supplier_payment",
              "labelKey": "option.slow_week_payroll.delay_supplier_payment",
              "tradeoffs": [
                "cash_now",
                "pay_later",
                "supplier_goodwill_risk"
              ],
              "effects": [
                {
                  "kind": "cash",
                  "amount": 55000,
                  "note": "supplier.payment_deferred"
                },
                {
                  "kind": "cash",
                  "amount": -55000,
                  "note": "supplier.payment_made",
                  "delay": 3
                },
                {
                  "kind": "stat",
                  "target": "ingredientCost",
                  "mode": "multiply",
                  "value": 1.02,
                  "note": "supplier.lost_discount"
                }
              ]
            },
            {
              "id": "run_promo",
              "labelKey": "option.slow_week_payroll.run_promo",
              "tradeoffs": [
                "traffic_up",
                "upfront_cost"
              ],
              "effects": [
                {
                  "kind": "expense",
                  "amount": 27000,
                  "note": "promo.cost"
                },
                {
                  "kind": "demand_mod",
                  "factor": {
                    "min": 1.1,
                    "max": 1.18
                  },
                  "duration": 2,
                  "note": "promo.traffic"
                }
              ]
            },
            {
              "id": "wait_it_out",
              "labelKey": "option.slow_week_payroll.wait_it_out",
              "tradeoffs": [
                "no_change",
                "cash_squeezed"
              ],
              "effects": []
            }
          ]
        },
        {
          "id": "loyalty_program",
          "version": 1,
          "category": "opportunity",
          "severity": "info",
          "titleKey": "event.loyalty_program.title",
          "summaryKey": "event.loyalty_program.summary",
          "preconditions": [
            {
              "stat": "periodIndex",
              "op": ">=",
              "value": 4
            },
            {
              "stat": "customers",
              "op": ">=",
              "value": 300
            }
          ],
          "baseProbability": 0.12,
          "modifiers": [],
          "cooldownPeriods": 3,
          "maxOccurrences": 2,
          "expiresAfter": 2,
          "defaultOptionId": "skip",
          "options": [
            {
              "id": "launch",
              "labelKey": "option.loyalty_program.launch",
              "tradeoffs": [
                "retention_up",
                "margin_down",
                "upfront_cost"
              ],
              "effects": [
                {
                  "kind": "expense",
                  "amount": 41000,
                  "note": "loyalty.setup_cost"
                },
                {
                  "kind": "stat",
                  "target": "ingredientCost",
                  "mode": "multiply",
                  "value": 1.025,
                  "note": "loyalty.reward_cost"
                },
                {
                  "kind": "stat",
                  "target": "loyalty",
                  "mode": "add",
                  "value": {
                    "min": 9,
                    "max": 14
                  },
                  "note": "loyalty.retention",
                  "delay": 2
                }
              ]
            },
            {
              "id": "pilot_small",
              "labelKey": "option.loyalty_program.pilot_small",
              "tradeoffs": [
                "retention_up_small",
                "margin_down_small",
                "low_risk"
              ],
              "effects": [
                {
                  "kind": "expense",
                  "amount": 11000,
                  "note": "loyalty.pilot_cost"
                },
                {
                  "kind": "stat",
                  "target": "ingredientCost",
                  "mode": "multiply",
                  "value": 1.01,
                  "note": "loyalty.pilot_reward_cost"
                },
                {
                  "kind": "stat",
                  "target": "loyalty",
                  "mode": "add",
                  "value": {
                    "min": 4,
                    "max": 7
                  },
                  "note": "loyalty.pilot_retention",
                  "delay": 2
                }
              ]
            },
            {
              "id": "skip",
              "labelKey": "option.loyalty_program.skip",
              "tradeoffs": [
                "margin_kept",
                "no_retention_boost"
              ],
              "effects": []
            }
          ]
        }
      ]
    }
  },
  {
    "business": "online_store",
    "hash": "m-01ea2878cc84ac",
    "contentVersion": "0.4.0",
    "model": {
      "params": {
        "version": "online-store-0.1.0",
        "runLengthWeeks": 12,
        "bankruptcyCashFloor": -100000,
        "reference": {
          "price": 4500,
          "openHours": 168,
          "weeklyVolume": 40
        },
        "start": {
          "price": 4500,
          "ingredientCost": 1575,
          "employees": 1,
          "hoursPerEmployee": 30,
          "wage": 1650,
          "openHours": 168,
          "marketing": 10000,
          "otherFixed": 15000,
          "awareness": 2,
          "reputation": 50,
          "loyalty": 10,
          "morale": 70
        },
        "demand": {
          "priceSensitivity": 2.2,
          "marketingHalfSaturation": 30000,
          "marketingMaxLift": 1.2,
          "marketingAwarenessGain": 0.8,
          "womRate": 0.1,
          "marketFitSpread": 0.5,
          "awarenessDecay": 0.01,
          "reputationFloor": 0.7,
          "reputationSpan": 0.6,
          "loyaltyFloor": 0.8,
          "loyaltySpan": 0.4,
          "seasonality": [
            0.92,
            0.9,
            0.93,
            0.96,
            1,
            0.96,
            0.92,
            0.94,
            1,
            1.1,
            1.3,
            1.4
          ],
          "noiseSpread": 0.1
        },
        "capacity": {
          "customersPerStaffHour": 1.8,
          "moraleFloor": 0.8
        },
        "service": {
          "baseWaitMinutes": 1,
          "waitKnee": 0.7,
          "waitCoefficient": 20,
          "maxWaitMinutes": 14,
          "waitTolerance": 3,
          "waitPenaltyPerMinute": 6,
          "lostPenalty": 60,
          "complaintRate": 0.02,
          "lostComplaintRate": 0.05
        },
        "reputation": {
          "rate": 0.15,
          "serviceWeight": 0.7,
          "valueWeight": 0.3,
          "valueBase": 65,
          "valuePricePenalty": 100
        },
        "loyalty": {
          "rate": 0.045
        },
        "morale": {
          "rate": 0.2,
          "neutral": 70,
          "payWeight": 0.5,
          "workloadKnee": 0.9,
          "workloadWeight": 0.5
        },
        "finance": {
          "payrollTaxRate": 0.1
        },
        "orderCosts": {
          "paymentFeeRate": 0.029,
          "paymentFeeFixed": 30,
          "shippingPerOrder": 800
        },
        "returns": {
          "baseRate": 0.1,
          "reputationSlope": 0.15,
          "maxRate": 0.35
        },
        "inventory": {
          "startUnits": 30,
          "startBuffer": 1,
          "leadTimeWeeks": 1
        },
        "events": {
          "maxNewPerPeriod": 2,
          "maxActive": 5
        },
        "meta": {
          "runLengthWeeks": {
            "source": "rule_of_thumb",
            "confidence": "high",
            "note": "Product decision (a first quarter, as for the coffee shop)"
          },
          "bankruptcyCashFloor": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "Small overdraft allowed before the business fails"
          },
          "reference": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "Reference price for demand scaling; opening hours are fixed"
          },
          "start": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "Starting lever values for a small handmade home-goods store"
          },
          "start.price": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "No source for average order value; a first guess"
          },
          "start.ingredientCost": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "No source for materials as a share of price; about 35% chosen so margins land near the range reported for small shops"
          },
          "start.wage": {
            "source": "rule_of_thumb",
            "confidence": "low",
            "note": "A part-time maker and packer; not checked against data"
          },
          "start.openHours": {
            "source": "rule_of_thumb",
            "confidence": "high",
            "note": "A website is always open: 168 hours, equal to the reference so it never changes demand"
          },
          "demand.priceSensitivity": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "Not calibrated; to be set in O3 and checked by sellers"
          },
          "demand": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "Demand shape: awareness ramp, reputation, seasonality, ad spend"
          },
          "demand.seasonality": {
            "source": "rule_of_thumb",
            "confidence": "low",
            "note": "Home goods sell most in the gift season; no data used"
          },
          "capacity": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "Orders made and packed per working hour"
          },
          "service": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "Days to ship and complaints as the team gets busy"
          },
          "reputation": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "How service and value move reputation"
          },
          "loyalty": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "How reputation builds repeat customers"
          },
          "morale": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "Pay and workload effects on morale"
          },
          "finance.payrollTaxRate": {
            "source": "rule_of_thumb",
            "confidence": "medium",
            "note": "Employer payroll costs on top of wages"
          },
          "finance": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "Payroll cost multiplier"
          },
          "orderCosts.paymentFeeRate": {
            "source": "benchmark",
            "confidence": "high",
            "note": "2.9% of the order for online cards (Stripe's published rate); a channel can set its own"
          },
          "orderCosts.paymentFeeFixed": {
            "source": "benchmark",
            "confidence": "high",
            "note": "30 cents per online card payment (Stripe's published rate)"
          },
          "orderCosts.shippingPerOrder": {
            "source": "benchmark",
            "confidence": "medium",
            "note": "About $8 for a 1 to 2 lb parcel, blended across zones (commercial and discounted USPS Ground Advantage rates)"
          },
          "orderCosts": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "Costs paid on every order"
          },
          "returns.baseRate": {
            "source": "benchmark",
            "confidence": "low",
            "note": "Home goods quoted between 8% and 23%; the low-middle taken because items are handmade and photographed"
          },
          "returns": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "Returns rise when reputation is poor; the slope and cap are not sourced"
          },
          "inventory": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "Stock policy: order up to demand x (lead time + buffer). No source for how much stock a small handmade seller holds or how long its materials take to arrive"
          },
          "events": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "Event pacing limits"
          }
        }
      },
      "locations": {
        "marketplace": {
          "id": "marketplace",
          "name": "Craft marketplace",
          "basePotentialCustomers": 480,
          "monthlyRent": 1000,
          "growthPerWeek": 0.003,
          "priceSensitivity": 1.35,
          "capacityFactor": 1,
          "paymentFeeRate": 0.095,
          "paymentFeeFixed": 45,
          "ratings": {
            "traffic": 5,
            "rent": 5,
            "competition": 5,
            "growth": 3
          }
        },
        "website": {
          "id": "website",
          "name": "Your own website",
          "basePotentialCustomers": 320,
          "monthlyRent": 3500,
          "growthPerWeek": 0.006,
          "priceSensitivity": 0.85,
          "capacityFactor": 1,
          "ratings": {
            "traffic": 2,
            "rent": 2,
            "competition": 2,
            "growth": 5
          }
        },
        "social": {
          "id": "social",
          "name": "Social media shop",
          "basePotentialCustomers": 390,
          "monthlyRent": 1500,
          "growthPerWeek": 0.002,
          "priceSensitivity": 1.1,
          "capacityFactor": 1,
          "paymentFeeRate": 0.05,
          "paymentFeeFixed": 40,
          "ratings": {
            "traffic": 3,
            "rent": 3,
            "competition": 3,
            "growth": 3
          }
        }
      },
      "events": [
        {
          "id": "shipping_rate_increase",
          "version": 1,
          "category": "supplier",
          "severity": "important",
          "titleKey": "event.shipping_rate_increase.title",
          "summaryKey": "event.shipping_rate_increase.summary",
          "preconditions": [
            {
              "stat": "periodIndex",
              "op": ">=",
              "value": 1
            }
          ],
          "baseProbability": 0,
          "modifiers": [],
          "cooldownPeriods": 0,
          "maxOccurrences": 1,
          "guaranteedAt": 2,
          "expiresAfter": 2,
          "defaultOptionId": "absorb",
          "onRaise": [
            {
              "kind": "stat",
              "target": "shippingCost",
              "mode": "multiply",
              "value": 1.2,
              "note": "shipping.rate_up"
            }
          ],
          "options": [
            {
              "id": "absorb",
              "labelKey": "option.shipping_rate_increase.absorb",
              "tradeoffs": [
                "profit_down",
                "customers_unchanged"
              ],
              "effects": []
            },
            {
              "id": "raise_prices",
              "labelKey": "option.shipping_rate_increase.raise_prices",
              "tradeoffs": [
                "margin_up",
                "demand_risk"
              ],
              "effects": [
                {
                  "kind": "stat",
                  "target": "price",
                  "mode": "multiply",
                  "value": 1.05,
                  "note": "pricing.raise"
                }
              ]
            },
            {
              "id": "switch_carrier",
              "labelKey": "option.shipping_rate_increase.switch_carrier",
              "tradeoffs": [
                "cost_down_later",
                "delivery_risk"
              ],
              "effects": [
                {
                  "kind": "expense",
                  "amount": 10000,
                  "note": "shipping.switch_cost"
                },
                {
                  "kind": "stat",
                  "target": "shippingCost",
                  "mode": "multiply",
                  "value": {
                    "min": 0.84,
                    "max": 0.94
                  },
                  "note": "shipping.switch_savings",
                  "delay": 2
                },
                {
                  "kind": "stat",
                  "target": "reputation",
                  "mode": "add",
                  "value": {
                    "min": -7,
                    "max": 0
                  },
                  "note": "shipping.slower_delivery",
                  "delay": 3
                }
              ]
            },
            {
              "id": "lighter_packaging",
              "labelKey": "option.shipping_rate_increase.lighter_packaging",
              "tradeoffs": [
                "upfront_cost",
                "cost_down_later"
              ],
              "effects": [
                {
                  "kind": "expense",
                  "amount": 12000,
                  "note": "shipping.packaging_cost"
                },
                {
                  "kind": "stat",
                  "target": "shippingCost",
                  "mode": "multiply",
                  "value": 0.93,
                  "note": "shipping.lighter_parcels",
                  "delay": 1
                }
              ]
            }
          ]
        },
        {
          "id": "viral_post",
          "version": 1,
          "category": "market",
          "severity": "important",
          "titleKey": "event.viral_post.title",
          "summaryKey": "event.viral_post.summary",
          "preconditions": [
            {
              "stat": "periodIndex",
              "op": ">=",
              "value": 3
            }
          ],
          "baseProbability": 0.08,
          "modifiers": [],
          "cooldownPeriods": 0,
          "maxOccurrences": 1,
          "expiresAfter": 1,
          "defaultOptionId": "ride_it_out",
          "onRaise": [
            {
              "kind": "demand_mod",
              "factor": {
                "min": 1.5,
                "max": 2
              },
              "duration": 2,
              "note": "viral.demand"
            },
            {
              "kind": "stat",
              "target": "awareness",
              "mode": "add",
              "value": {
                "min": 3,
                "max": 6
              },
              "note": "viral.awareness"
            }
          ],
          "options": [
            {
              "id": "hire_helper",
              "labelKey": "option.viral_post.hire_helper",
              "tradeoffs": [
                "capacity_up",
                "labor_cost_up"
              ],
              "effects": [
                {
                  "kind": "stat",
                  "target": "hoursPerEmployee",
                  "mode": "add",
                  "value": 12,
                  "note": "staffing.part_time_helper"
                }
              ]
            },
            {
              "id": "boost_with_ads",
              "labelKey": "option.viral_post.boost_with_ads",
              "tradeoffs": [
                "traffic_up",
                "upfront_cost",
                "team_strain"
              ],
              "effects": [
                {
                  "kind": "expense",
                  "amount": 25000,
                  "note": "viral.ads_cost"
                },
                {
                  "kind": "demand_mod",
                  "factor": {
                    "min": 1.08,
                    "max": 1.15
                  },
                  "duration": 2,
                  "note": "viral.ads_extra"
                },
                {
                  "kind": "stat",
                  "target": "morale",
                  "mode": "add",
                  "value": -2,
                  "note": "viral.team_strain"
                }
              ]
            },
            {
              "id": "raise_prices",
              "labelKey": "option.viral_post.raise_prices",
              "tradeoffs": [
                "margin_up",
                "demand_risk"
              ],
              "effects": [
                {
                  "kind": "stat",
                  "target": "price",
                  "mode": "multiply",
                  "value": 1.08,
                  "note": "viral.price_up"
                },
                {
                  "kind": "stat",
                  "target": "price",
                  "mode": "multiply",
                  "value": 0.9259259259259258,
                  "note": "viral.price_back",
                  "delay": 3
                }
              ]
            },
            {
              "id": "ride_it_out",
              "labelKey": "option.viral_post.ride_it_out",
              "tradeoffs": [
                "no_cost",
                "lost_sales_risk"
              ],
              "effects": []
            }
          ]
        },
        {
          "id": "ad_costs_rise",
          "version": 1,
          "category": "market",
          "severity": "watch",
          "titleKey": "event.ad_costs_rise.title",
          "summaryKey": "event.ad_costs_rise.summary",
          "preconditions": [
            {
              "stat": "periodIndex",
              "op": ">=",
              "value": 3
            },
            {
              "stat": "marketing",
              "op": ">=",
              "value": 8000
            }
          ],
          "baseProbability": 0.08,
          "modifiers": [],
          "cooldownPeriods": 4,
          "maxOccurrences": 1,
          "expiresAfter": 1,
          "defaultOptionId": "keep_spending",
          "onRaise": [
            {
              "kind": "demand_mod",
              "factor": {
                "min": 0.93,
                "max": 0.97
              },
              "duration": 3,
              "note": "ads.pricier"
            }
          ],
          "options": [
            {
              "id": "keep_spending",
              "labelKey": "option.ad_costs_rise.keep_spending",
              "tradeoffs": [
                "profit_down",
                "no_change"
              ],
              "effects": []
            },
            {
              "id": "cut_ads",
              "labelKey": "option.ad_costs_rise.cut_ads",
              "tradeoffs": [
                "cost_down_now",
                "traffic_down"
              ],
              "effects": [
                {
                  "kind": "stat",
                  "target": "marketing",
                  "mode": "multiply",
                  "value": 0.5,
                  "note": "ads.cut"
                },
                {
                  "kind": "stat",
                  "target": "marketing",
                  "mode": "multiply",
                  "value": 2,
                  "note": "ads.resume",
                  "delay": 3
                }
              ]
            },
            {
              "id": "build_email_list",
              "labelKey": "option.ad_costs_rise.build_email_list",
              "tradeoffs": [
                "retention_up_small",
                "upfront_cost",
                "slow"
              ],
              "effects": [
                {
                  "kind": "expense",
                  "amount": 15000,
                  "note": "email.setup"
                },
                {
                  "kind": "stat",
                  "target": "loyalty",
                  "mode": "add",
                  "value": {
                    "min": 3,
                    "max": 6
                  },
                  "note": "email.repeat_customers",
                  "delay": 2
                }
              ]
            }
          ]
        },
        {
          "id": "damaged_shipment",
          "version": 1,
          "category": "operations",
          "severity": "important",
          "titleKey": "event.damaged_shipment.title",
          "summaryKey": "event.damaged_shipment.summary",
          "preconditions": [
            {
              "stat": "periodIndex",
              "op": ">=",
              "value": 3
            }
          ],
          "baseProbability": 0.07,
          "modifiers": [
            {
              "when": {
                "stat": "utilization",
                "op": ">=",
                "value": 0.9
              },
              "multiplier": 2
            }
          ],
          "cooldownPeriods": 0,
          "maxOccurrences": 1,
          "expiresAfter": 1,
          "defaultOptionId": "ignore",
          "onRaise": [
            {
              "kind": "stat",
              "target": "reputation",
              "mode": "add",
              "value": {
                "min": -6,
                "max": -3
              },
              "note": "damage.reputation_hit"
            }
          ],
          "options": [
            {
              "id": "replace_free",
              "labelKey": "option.damaged_shipment.replace_free",
              "tradeoffs": [
                "upfront_cost",
                "reputation_recovers"
              ],
              "effects": [
                {
                  "kind": "expense",
                  "amount": 24000,
                  "note": "damage.replacements"
                },
                {
                  "kind": "stat",
                  "target": "reputation",
                  "mode": "add",
                  "value": {
                    "min": 2,
                    "max": 4
                  },
                  "note": "damage.goodwill",
                  "delay": 1
                }
              ]
            },
            {
              "id": "refund_only",
              "labelKey": "option.damaged_shipment.refund_only",
              "tradeoffs": [
                "cost_now",
                "reputation_stays_low"
              ],
              "effects": [
                {
                  "kind": "expense",
                  "amount": 12000,
                  "note": "damage.refunds"
                },
                {
                  "kind": "stat",
                  "target": "reputation",
                  "mode": "add",
                  "value": {
                    "min": 1,
                    "max": 3
                  },
                  "note": "damage.goodwill",
                  "delay": 1
                }
              ]
            },
            {
              "id": "better_packaging",
              "labelKey": "option.damaged_shipment.better_packaging",
              "tradeoffs": [
                "upfront_cost",
                "ongoing_cost",
                "reputation_up_later"
              ],
              "effects": [
                {
                  "kind": "expense",
                  "amount": 45000,
                  "note": "damage.packaging_upgrade"
                },
                {
                  "kind": "stat",
                  "target": "shippingCost",
                  "mode": "add",
                  "value": 40,
                  "note": "damage.extra_padding"
                },
                {
                  "kind": "stat",
                  "target": "reputation",
                  "mode": "add",
                  "value": {
                    "min": 3,
                    "max": 5
                  },
                  "note": "damage.fewer_breakages",
                  "delay": 2
                }
              ]
            },
            {
              "id": "ignore",
              "labelKey": "option.damaged_shipment.ignore",
              "tradeoffs": [
                "no_cost",
                "reputation_stays_low"
              ],
              "effects": []
            }
          ]
        },
        {
          "id": "platform_fee_rise",
          "version": 1,
          "category": "finance",
          "severity": "watch",
          "titleKey": "event.platform_fee_rise.title",
          "summaryKey": "event.platform_fee_rise.summary",
          "preconditions": [
            {
              "stat": "periodIndex",
              "op": ">=",
              "value": 4
            }
          ],
          "baseProbability": 0.07,
          "modifiers": [],
          "cooldownPeriods": 0,
          "maxOccurrences": 1,
          "expiresAfter": 1,
          "defaultOptionId": "accept",
          "onRaise": [
            {
              "kind": "stat",
              "target": "otherFixed",
              "mode": "add",
              "value": 2500,
              "note": "platform.fee_up"
            }
          ],
          "options": [
            {
              "id": "accept",
              "labelKey": "option.platform_fee_rise.accept",
              "tradeoffs": [
                "ongoing_cost",
                "no_risk"
              ],
              "effects": []
            },
            {
              "id": "pay_annual",
              "labelKey": "option.platform_fee_rise.pay_annual",
              "tradeoffs": [
                "cost_now",
                "cost_down_later"
              ],
              "effects": [
                {
                  "kind": "expense",
                  "amount": 30000,
                  "note": "platform.annual_prepay"
                },
                {
                  "kind": "stat",
                  "target": "otherFixed",
                  "mode": "add",
                  "value": -2000,
                  "note": "platform.annual_discount"
                }
              ]
            },
            {
              "id": "switch_platform",
              "labelKey": "option.platform_fee_rise.switch_platform",
              "tradeoffs": [
                "upfront_cost",
                "sales_down",
                "cost_down_later"
              ],
              "effects": [
                {
                  "kind": "expense",
                  "amount": 35000,
                  "note": "platform.migration"
                },
                {
                  "kind": "demand_mod",
                  "factor": {
                    "min": 0.85,
                    "max": 0.92
                  },
                  "duration": 2,
                  "note": "platform.migration_dip"
                },
                {
                  "kind": "stat",
                  "target": "otherFixed",
                  "mode": "add",
                  "value": -3000,
                  "note": "platform.cheaper",
                  "delay": 1
                }
              ]
            }
          ]
        },
        {
          "id": "valentines_rush",
          "version": 2,
          "category": "seasonal",
          "severity": "watch",
          "titleKey": "event.valentines_rush.title",
          "summaryKey": "event.valentines_rush.summary",
          "preconditions": [
            {
              "stat": "periodIndex",
              "op": ">=",
              "value": 4
            }
          ],
          "baseProbability": 0,
          "modifiers": [],
          "cooldownPeriods": 0,
          "maxOccurrences": 1,
          "guaranteedAt": 5,
          "expiresAfter": 1,
          "defaultOptionId": "do_nothing",
          "onRaise": [
            {
              "kind": "demand_mod",
              "factor": {
                "min": 1.25,
                "max": 1.4
              },
              "duration": 2,
              "note": "gifts.demand",
              "delay": 1
            }
          ],
          "options": [
            {
              "id": "stock_up_early",
              "labelKey": "option.valentines_rush.stock_up_early",
              "tradeoffs": [
                "stock_cash_tied",
                "stockout_risk_down"
              ],
              "effects": [
                {
                  "kind": "stat",
                  "target": "stockBuffer",
                  "mode": "add",
                  "value": 1.5,
                  "note": "gifts.stock_up"
                },
                {
                  "kind": "stat",
                  "target": "stockBuffer",
                  "mode": "add",
                  "value": -1.5,
                  "note": "gifts.stock_normal",
                  "delay": 3
                }
              ]
            },
            {
              "id": "gift_ads",
              "labelKey": "option.valentines_rush.gift_ads",
              "tradeoffs": [
                "traffic_up_briefly",
                "upfront_cost"
              ],
              "effects": [
                {
                  "kind": "expense",
                  "amount": 10000,
                  "note": "gifts.ads_cost"
                },
                {
                  "kind": "demand_mod",
                  "factor": {
                    "min": 1.12,
                    "max": 1.22
                  },
                  "duration": 2,
                  "note": "gifts.ads_demand",
                  "delay": 1
                }
              ]
            },
            {
              "id": "seasonal_pricing",
              "labelKey": "option.valentines_rush.seasonal_pricing",
              "tradeoffs": [
                "margin_up",
                "demand_risk"
              ],
              "effects": [
                {
                  "kind": "stat",
                  "target": "price",
                  "mode": "multiply",
                  "value": 1.08,
                  "note": "gifts.seasonal_price",
                  "delay": 1
                },
                {
                  "kind": "stat",
                  "target": "price",
                  "mode": "multiply",
                  "value": 0.9259259259259258,
                  "note": "gifts.price_back",
                  "delay": 3
                }
              ]
            },
            {
              "id": "do_nothing",
              "labelKey": "option.valentines_rush.do_nothing",
              "tradeoffs": [
                "no_cost",
                "stockout_risk"
              ],
              "effects": []
            }
          ]
        },
        {
          "id": "wholesale_offer",
          "version": 1,
          "category": "opportunity",
          "severity": "watch",
          "titleKey": "event.wholesale_offer.title",
          "summaryKey": "event.wholesale_offer.summary",
          "preconditions": [
            {
              "stat": "periodIndex",
              "op": ">=",
              "value": 3
            }
          ],
          "baseProbability": 0,
          "modifiers": [],
          "cooldownPeriods": 0,
          "maxOccurrences": 1,
          "guaranteedAt": 4,
          "expiresAfter": 1,
          "defaultOptionId": "decline",
          "options": [
            {
              "id": "accept_full",
              "labelKey": "option.wholesale_offer.accept_full",
              "tradeoffs": [
                "profit_up",
                "cash_tied_up",
                "team_strain"
              ],
              "effects": [
                {
                  "kind": "sale",
                  "revenue": {
                    "min": 320000,
                    "max": 340000
                  },
                  "note": "wholesale.full_order",
                  "cost": {
                    "min": 255000,
                    "max": 270000
                  },
                  "cashDelay": 4
                },
                {
                  "kind": "stat",
                  "target": "morale",
                  "mode": "add",
                  "value": {
                    "min": -2,
                    "max": -1
                  },
                  "note": "wholesale.team_strain"
                }
              ]
            },
            {
              "id": "accept_with_deposit",
              "labelKey": "option.wholesale_offer.accept_with_deposit",
              "tradeoffs": [
                "profit_up_smaller",
                "less_cash_tied_up",
                "team_strain_small"
              ],
              "effects": [
                {
                  "kind": "sale",
                  "revenue": 115000,
                  "note": "wholesale.deposit",
                  "cost": 92000
                },
                {
                  "kind": "sale",
                  "revenue": 115000,
                  "note": "wholesale.balance",
                  "cost": 86000,
                  "cashDelay": 4
                },
                {
                  "kind": "stat",
                  "target": "morale",
                  "mode": "add",
                  "value": -1,
                  "note": "wholesale.team_strain_small"
                }
              ]
            },
            {
              "id": "partial",
              "labelKey": "option.wholesale_offer.partial",
              "tradeoffs": [
                "profit_up_small",
                "cash_tied_up_small"
              ],
              "effects": [
                {
                  "kind": "sale",
                  "revenue": {
                    "min": 165000,
                    "max": 175000
                  },
                  "note": "wholesale.partial_order",
                  "cost": {
                    "min": 130000,
                    "max": 138000
                  },
                  "cashDelay": 4
                }
              ]
            },
            {
              "id": "decline",
              "labelKey": "option.wholesale_offer.decline",
              "tradeoffs": [
                "no_risk",
                "opportunity_missed"
              ],
              "effects": []
            }
          ]
        },
        {
          "id": "supplier_delay",
          "version": 2,
          "category": "supplier",
          "severity": "important",
          "titleKey": "event.supplier_delay.title",
          "summaryKey": "event.supplier_delay.summary",
          "preconditions": [
            {
              "stat": "periodIndex",
              "op": ">=",
              "value": 3
            }
          ],
          "baseProbability": 0.07,
          "modifiers": [],
          "cooldownPeriods": 0,
          "maxOccurrences": 1,
          "expiresAfter": 1,
          "defaultOptionId": "wait_it_out",
          "onRaise": [
            {
              "kind": "stat",
              "target": "leadTime",
              "mode": "add",
              "value": 2,
              "note": "delay.slower_supplier"
            },
            {
              "kind": "stat",
              "target": "leadTime",
              "mode": "add",
              "value": -2,
              "note": "delay.supplier_recovers",
              "delay": 3
            }
          ],
          "options": [
            {
              "id": "rush_freight",
              "labelKey": "option.supplier_delay.rush_freight",
              "tradeoffs": [
                "upfront_cost",
                "stockout_risk_down"
              ],
              "effects": [
                {
                  "kind": "expense",
                  "amount": 15000,
                  "note": "delay.rush_freight"
                },
                {
                  "kind": "stat",
                  "target": "leadTime",
                  "mode": "add",
                  "value": -1,
                  "note": "delay.rush_speeds_up"
                },
                {
                  "kind": "stat",
                  "target": "leadTime",
                  "mode": "add",
                  "value": 1,
                  "note": "delay.rush_ends",
                  "delay": 3
                }
              ]
            },
            {
              "id": "backup_supplier",
              "labelKey": "option.supplier_delay.backup_supplier",
              "tradeoffs": [
                "cost_up",
                "stockout_risk_down"
              ],
              "effects": [
                {
                  "kind": "stat",
                  "target": "ingredientCost",
                  "mode": "multiply",
                  "value": 1.04,
                  "note": "delay.backup_costs"
                },
                {
                  "kind": "stat",
                  "target": "leadTime",
                  "mode": "add",
                  "value": -1,
                  "note": "delay.backup_is_quicker"
                },
                {
                  "kind": "stat",
                  "target": "leadTime",
                  "mode": "add",
                  "value": 1,
                  "note": "delay.backup_ends",
                  "delay": 3
                }
              ]
            },
            {
              "id": "extra_stock",
              "labelKey": "option.supplier_delay.extra_stock",
              "tradeoffs": [
                "stock_cash_tied",
                "stockout_risk_down"
              ],
              "effects": [
                {
                  "kind": "stat",
                  "target": "stockBuffer",
                  "mode": "add",
                  "value": 1.5,
                  "note": "delay.cover_the_gap"
                },
                {
                  "kind": "stat",
                  "target": "stockBuffer",
                  "mode": "add",
                  "value": -1.5,
                  "note": "delay.back_to_normal",
                  "delay": 4
                }
              ]
            },
            {
              "id": "wait_it_out",
              "labelKey": "option.supplier_delay.wait_it_out",
              "tradeoffs": [
                "no_cost",
                "stockout_risk"
              ],
              "effects": []
            }
          ]
        },
        {
          "id": "copycat_seller",
          "version": 1,
          "category": "market",
          "severity": "important",
          "titleKey": "event.copycat_seller.title",
          "summaryKey": "event.copycat_seller.summary",
          "preconditions": [
            {
              "stat": "periodIndex",
              "op": ">=",
              "value": 4
            }
          ],
          "baseProbability": 0.08,
          "modifiers": [],
          "cooldownPeriods": 0,
          "maxOccurrences": 1,
          "expiresAfter": 1,
          "defaultOptionId": "ignore",
          "onRaise": [
            {
              "kind": "demand_mod",
              "factor": {
                "min": 0.82,
                "max": 0.9
              },
              "duration": 5,
              "note": "copycat.undercut"
            }
          ],
          "options": [
            {
              "id": "match_price",
              "labelKey": "option.copycat_seller.match_price",
              "tradeoffs": [
                "customers_protected",
                "margin_down"
              ],
              "effects": [
                {
                  "kind": "stat",
                  "target": "price",
                  "mode": "multiply",
                  "value": 0.97,
                  "note": "pricing.match_copycat"
                },
                {
                  "kind": "demand_mod",
                  "factor": {
                    "min": 1.08,
                    "max": 1.14
                  },
                  "duration": 4,
                  "note": "copycat.price_recovery"
                }
              ]
            },
            {
              "id": "new_designs",
              "labelKey": "option.copycat_seller.new_designs",
              "tradeoffs": [
                "reputation_up_later",
                "upfront_cost",
                "slow"
              ],
              "effects": [
                {
                  "kind": "expense",
                  "amount": 30000,
                  "note": "copycat.new_designs"
                },
                {
                  "kind": "stat",
                  "target": "reputation",
                  "mode": "add",
                  "value": {
                    "min": 2,
                    "max": 4
                  },
                  "note": "copycat.stand_out",
                  "delay": 2
                },
                {
                  "kind": "demand_mod",
                  "factor": {
                    "min": 1.08,
                    "max": 1.16
                  },
                  "duration": 4,
                  "note": "copycat.fresh_range",
                  "delay": 2
                }
              ]
            },
            {
              "id": "ignore",
              "labelKey": "option.copycat_seller.ignore",
              "tradeoffs": [
                "margin_kept",
                "traffic_down"
              ],
              "effects": []
            }
          ]
        },
        {
          "id": "repeat_customer_rewards",
          "version": 1,
          "category": "opportunity",
          "severity": "watch",
          "titleKey": "event.repeat_customer_rewards.title",
          "summaryKey": "event.repeat_customer_rewards.summary",
          "preconditions": [
            {
              "stat": "periodIndex",
              "op": ">=",
              "value": 4
            },
            {
              "stat": "customers",
              "op": ">=",
              "value": 25
            }
          ],
          "baseProbability": 0.12,
          "modifiers": [],
          "cooldownPeriods": 3,
          "maxOccurrences": 2,
          "expiresAfter": 2,
          "defaultOptionId": "skip",
          "options": [
            {
              "id": "launch",
              "labelKey": "option.repeat_customer_rewards.launch",
              "tradeoffs": [
                "retention_up",
                "margin_down",
                "upfront_cost"
              ],
              "effects": [
                {
                  "kind": "expense",
                  "amount": 15000,
                  "note": "rewards.setup_cost"
                },
                {
                  "kind": "stat",
                  "target": "ingredientCost",
                  "mode": "multiply",
                  "value": 1.03,
                  "note": "rewards.discount_cost"
                },
                {
                  "kind": "stat",
                  "target": "loyalty",
                  "mode": "add",
                  "value": {
                    "min": 14,
                    "max": 22
                  },
                  "note": "rewards.retention",
                  "delay": 2
                }
              ]
            },
            {
              "id": "pilot_small",
              "labelKey": "option.repeat_customer_rewards.pilot_small",
              "tradeoffs": [
                "retention_up_small",
                "margin_down_small",
                "low_risk"
              ],
              "effects": [
                {
                  "kind": "expense",
                  "amount": 5000,
                  "note": "rewards.pilot_cost"
                },
                {
                  "kind": "stat",
                  "target": "ingredientCost",
                  "mode": "multiply",
                  "value": 1.015,
                  "note": "rewards.pilot_discount_cost"
                },
                {
                  "kind": "stat",
                  "target": "loyalty",
                  "mode": "add",
                  "value": {
                    "min": 6,
                    "max": 10
                  },
                  "note": "rewards.pilot_retention",
                  "delay": 2
                }
              ]
            },
            {
              "id": "skip",
              "labelKey": "option.repeat_customer_rewards.skip",
              "tradeoffs": [
                "margin_kept",
                "no_retention_boost"
              ],
              "effects": []
            }
          ]
        },
        {
          "id": "bulk_materials_deal",
          "version": 1,
          "category": "supplier",
          "severity": "watch",
          "titleKey": "event.bulk_materials_deal.title",
          "summaryKey": "event.bulk_materials_deal.summary",
          "preconditions": [
            {
              "stat": "periodIndex",
              "op": ">=",
              "value": 3
            }
          ],
          "baseProbability": 0,
          "modifiers": [],
          "cooldownPeriods": 0,
          "maxOccurrences": 1,
          "guaranteedAt": 7,
          "expiresAfter": 1,
          "defaultOptionId": "skip",
          "options": [
            {
              "id": "stock_up",
              "labelKey": "option.bulk_materials_deal.stock_up",
              "tradeoffs": [
                "margin_up",
                "stock_cash_tied",
                "stockout_risk_down"
              ],
              "effects": [
                {
                  "kind": "stat",
                  "target": "ingredientCost",
                  "mode": "multiply",
                  "value": 0.87,
                  "note": "bulk.discount"
                },
                {
                  "kind": "stat",
                  "target": "stockBuffer",
                  "mode": "add",
                  "value": 2,
                  "note": "bulk.more_stock"
                },
                {
                  "kind": "stat",
                  "target": "ingredientCost",
                  "mode": "multiply",
                  "value": 1.1494252873563218,
                  "note": "bulk.discount_ends",
                  "delay": 5
                },
                {
                  "kind": "stat",
                  "target": "stockBuffer",
                  "mode": "add",
                  "value": -2,
                  "note": "bulk.back_to_normal",
                  "delay": 5
                }
              ]
            },
            {
              "id": "take_some",
              "labelKey": "option.bulk_materials_deal.take_some",
              "tradeoffs": [
                "margin_up_small",
                "stock_cash_tied_small"
              ],
              "effects": [
                {
                  "kind": "stat",
                  "target": "ingredientCost",
                  "mode": "multiply",
                  "value": 0.94,
                  "note": "bulk.small_discount"
                },
                {
                  "kind": "stat",
                  "target": "stockBuffer",
                  "mode": "add",
                  "value": 0.8,
                  "note": "bulk.some_more_stock"
                },
                {
                  "kind": "stat",
                  "target": "ingredientCost",
                  "mode": "multiply",
                  "value": 1.0638297872340425,
                  "note": "bulk.discount_ends",
                  "delay": 5
                },
                {
                  "kind": "stat",
                  "target": "stockBuffer",
                  "mode": "add",
                  "value": -0.8,
                  "note": "bulk.back_to_normal",
                  "delay": 5
                }
              ]
            },
            {
              "id": "skip",
              "labelKey": "option.bulk_materials_deal.skip",
              "tradeoffs": [
                "cash_kept",
                "margin_kept"
              ],
              "effects": []
            }
          ]
        }
      ]
    }
  },
  {
    "business": "coffee_shop",
    "hash": "m-104abe72bf915d",
    "contentVersion": "0.5.0",
    "model": {
      "params": {
        "version": "coffee-shop-0.1.0",
        "runLengthWeeks": 12,
        "bankruptcyCashFloor": -200000,
        "reference": {
          "price": 500,
          "openHours": 70
        },
        "start": {
          "price": 500,
          "ingredientCost": 162,
          "employees": 3,
          "hoursPerEmployee": 30,
          "wage": 2050,
          "openHours": 70,
          "marketing": 15000,
          "otherFixed": 75000,
          "awareness": 4,
          "reputation": 50,
          "loyalty": 20,
          "morale": 70
        },
        "demand": {
          "priceSensitivity": 1.5,
          "marketingHalfSaturation": 20000,
          "marketingMaxLift": 0.25,
          "marketingAwarenessGain": 3.3,
          "womRate": 0.39,
          "marketFitSpread": 0.63,
          "awarenessDecay": 0.01,
          "reputationFloor": 0.7,
          "reputationSpan": 0.6,
          "loyaltyFloor": 0.7,
          "loyaltySpan": 0.36,
          "seasonality": [
            1.04,
            1.02,
            1,
            0.98,
            0.97,
            0.95,
            0.94,
            0.95,
            1,
            1.03,
            1.05,
            1.07
          ],
          "noiseSpread": 0.085
        },
        "capacity": {
          "customersPerStaffHour": 16,
          "moraleFloor": 0.69
        },
        "service": {
          "baseWaitMinutes": 2,
          "waitKnee": 0.6,
          "waitCoefficient": 30,
          "maxWaitMinutes": 20,
          "waitTolerance": 4,
          "waitPenaltyPerMinute": 6,
          "lostPenalty": 60,
          "complaintRate": 0.02,
          "lostComplaintRate": 0.05
        },
        "reputation": {
          "rate": 0.15,
          "serviceWeight": 0.7,
          "valueWeight": 0.3,
          "valueBase": 65,
          "valuePricePenalty": 100
        },
        "loyalty": {
          "rate": 0.045
        },
        "morale": {
          "rate": 0.2,
          "neutral": 70,
          "payWeight": 0.5,
          "workloadKnee": 0.9,
          "workloadWeight": 0.5
        },
        "finance": {
          "payrollTaxRate": 0.1
        },
        "otherFixedLines": [
          {
            "id": "utilities",
            "cents": 21000
          },
          {
            "id": "insurance",
            "cents": 8000
          },
          {
            "id": "pos_internet",
            "cents": 6000
          },
          {
            "id": "accounting_licences",
            "cents": 7000
          },
          {
            "id": "repairs_cleaning",
            "cents": 14000
          },
          {
            "id": "everything_else",
            "cents": 19000
          }
        ],
        "cardFees": {
          "rate": 0.026,
          "fixed": 15
        },
        "events": {
          "maxNewPerPeriod": 2,
          "maxActive": 5
        },
        "meta": {
          "runLengthWeeks": {
            "source": "rule_of_thumb",
            "confidence": "high",
            "note": "Product decision (Stage 0)"
          },
          "bankruptcyCashFloor": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "Small overdraft allowed before the business fails"
          },
          "reference": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "Reference price and opening hours for demand scaling"
          },
          "start": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "Starting lever values for a typical small coffee shop"
          },
          "start.ingredientCost": {
            "source": "rule_of_thumb",
            "confidence": "medium",
            "note": "Matches the spec's worked example ($1.62 on a $5.00 drink, ~32% cost of goods)"
          },
          "start.wage": {
            "source": "benchmark",
            "confidence": "medium",
            "note": "Typical US barista wage; verify against current data"
          },
          "demand.priceSensitivity": {
            "source": "rule_of_thumb",
            "confidence": "low",
            "note": "Tuned in M3: below about 1.5 a price rise always pays at this margin, so pricing stops being a decision"
          },
          "demand": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "Demand shape: awareness ramp, reputation, seasonality, marketing"
          },
          "capacity": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "Throughput per staffed hour"
          },
          "service": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "Wait time and complaint response to utilization"
          },
          "reputation": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "How service quality and value move reputation"
          },
          "loyalty": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "How reputation builds repeat customers"
          },
          "morale": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "Pay and workload effects on morale"
          },
          "finance.payrollTaxRate": {
            "source": "rule_of_thumb",
            "confidence": "medium",
            "note": "Employer payroll costs on top of wages"
          },
          "finance": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "Payroll cost multiplier"
          },
          "otherFixedLines": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "The $750 a week split into named lines. Utilities ($910 a month), insurance ($347) and POS plus internet ($260) sit inside published ranges ($500 to $2,500; $200 to $500; $100 to $500 for technology), all from vendor blogs; the other three lines have no source"
          },
          "otherFixedLines.everything_else": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "The least supported line: it is what is left of the $750 after the named ones. Ask owners what belongs here, or whether the total is too high"
          },
          "cardFees": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "Card fees on each sale"
          },
          "cardFees.rate": {
            "source": "benchmark",
            "confidence": "medium",
            "note": "2.6% of the sale: Square's listed in-person rate in 2026 (Stripe Terminal lists 2.7%, Toast 2.49% to 3.09%). Treats every sale as a card sale"
          },
          "cardFees.fixed": {
            "source": "benchmark",
            "confidence": "medium",
            "note": "15 cents per card sale: Square's listed in-person rate (sources disagree on Stripe: 5 to 10 cents). On a $5 drink the fee is about 28 cents, 5.6% of the price"
          },
          "events": {
            "source": "designer_estimate",
            "confidence": "low",
            "note": "Event pacing limits"
          }
        }
      },
      "locations": {
        "downtown": {
          "id": "downtown",
          "name": "Downtown",
          "basePotentialCustomers": 2400,
          "monthlyRent": 520000,
          "growthPerWeek": 0.004,
          "priceSensitivity": 1,
          "capacityFactor": 1,
          "ratings": {
            "traffic": 5,
            "rent": 5,
            "competition": 4,
            "growth": 5
          }
        },
        "residential": {
          "id": "residential",
          "name": "Residential",
          "basePotentialCustomers": 1200,
          "monthlyRent": 220000,
          "growthPerWeek": 0.002,
          "priceSensitivity": 0.9,
          "capacityFactor": 0.7,
          "ratings": {
            "traffic": 3,
            "rent": 2,
            "competition": 2,
            "growth": 3
          }
        },
        "university": {
          "id": "university",
          "name": "University",
          "basePotentialCustomers": 1900,
          "monthlyRent": 320000,
          "growthPerWeek": 0.003,
          "priceSensitivity": 1.2,
          "capacityFactor": 0.95,
          "ratings": {
            "traffic": 5,
            "rent": 3,
            "competition": 4,
            "growth": 4
          }
        }
      },
      "events": [
        {
          "id": "supplier_price_increase",
          "version": 1,
          "category": "supplier",
          "severity": "important",
          "titleKey": "event.supplier_price_increase.title",
          "summaryKey": "event.supplier_price_increase.summary",
          "preconditions": [
            {
              "stat": "periodIndex",
              "op": ">=",
              "value": 1
            }
          ],
          "baseProbability": 0,
          "modifiers": [],
          "cooldownPeriods": 0,
          "maxOccurrences": 1,
          "guaranteedAt": 2,
          "expiresAfter": 2,
          "defaultOptionId": "keep_price",
          "onRaise": [
            {
              "kind": "stat",
              "target": "ingredientCost",
              "mode": "multiply",
              "value": 1.11,
              "note": "supplier.cost_up"
            }
          ],
          "options": [
            {
              "id": "keep_price",
              "labelKey": "option.supplier_price_increase.keep_price",
              "tradeoffs": [
                "profit_down",
                "customers_unchanged"
              ],
              "effects": []
            },
            {
              "id": "raise_price",
              "labelKey": "option.supplier_price_increase.raise_price",
              "tradeoffs": [
                "margin_up",
                "demand_risk"
              ],
              "effects": [
                {
                  "kind": "stat",
                  "target": "price",
                  "mode": "multiply",
                  "value": 1.06,
                  "note": "pricing.raise"
                }
              ]
            },
            {
              "id": "switch_supplier",
              "labelKey": "option.supplier_price_increase.switch_supplier",
              "tradeoffs": [
                "cost_down_later",
                "quality_risk"
              ],
              "effects": [
                {
                  "kind": "stat",
                  "target": "ingredientCost",
                  "mode": "multiply",
                  "value": {
                    "min": 0.86,
                    "max": 0.96
                  },
                  "delay": 2,
                  "note": "supplier.switch_savings"
                },
                {
                  "kind": "stat",
                  "target": "reputation",
                  "mode": "add",
                  "value": {
                    "min": -4,
                    "max": 1
                  },
                  "delay": 3,
                  "note": "supplier.quality_risk"
                }
              ]
            },
            {
              "id": "reduce_portion",
              "labelKey": "option.supplier_price_increase.reduce_portion",
              "tradeoffs": [
                "cost_down_now",
                "customer_sentiment_risk"
              ],
              "effects": [
                {
                  "kind": "stat",
                  "target": "ingredientCost",
                  "mode": "multiply",
                  "value": 0.9,
                  "note": "portion.smaller"
                },
                {
                  "kind": "stat",
                  "target": "reputation",
                  "mode": "add",
                  "value": {
                    "min": -3,
                    "max": -1
                  },
                  "note": "portion.complaints"
                },
                {
                  "kind": "stat",
                  "target": "loyalty",
                  "mode": "add",
                  "value": -1.5,
                  "note": "portion.loyalty"
                }
              ]
            }
          ]
        },
        {
          "id": "saturday_rush",
          "version": 1,
          "category": "operations",
          "severity": "watch",
          "titleKey": "event.saturday_rush.title",
          "summaryKey": "event.saturday_rush.summary",
          "preconditions": [
            {
              "stat": "periodIndex",
              "op": ">=",
              "value": 3
            }
          ],
          "baseProbability": 0.15,
          "modifiers": [
            {
              "when": {
                "stat": "utilization",
                "op": ">=",
                "value": 0.8
              },
              "multiplier": 2
            }
          ],
          "cooldownPeriods": 4,
          "maxOccurrences": 2,
          "guaranteedAt": 7,
          "expiresAfter": 1,
          "defaultOptionId": "do_nothing",
          "onRaise": [
            {
              "kind": "demand_mod",
              "factor": {
                "min": 1.12,
                "max": 1.22
              },
              "duration": 3,
              "note": "rush.demand"
            }
          ],
          "options": [
            {
              "id": "add_shift",
              "labelKey": "option.saturday_rush.add_shift",
              "tradeoffs": [
                "capacity_up",
                "labor_cost_up"
              ],
              "effects": [
                {
                  "kind": "stat",
                  "target": "employees",
                  "mode": "add",
                  "value": 1,
                  "note": "staffing.hire"
                }
              ]
            },
            {
              "id": "extend_hours",
              "labelKey": "option.saturday_rush.extend_hours",
              "tradeoffs": [
                "demand_up",
                "staff_strain"
              ],
              "effects": [
                {
                  "kind": "stat",
                  "target": "openHours",
                  "mode": "add",
                  "value": 8,
                  "note": "hours.extend"
                },
                {
                  "kind": "stat",
                  "target": "hoursPerEmployee",
                  "mode": "add",
                  "value": 4,
                  "note": "hours.staff_longer"
                },
                {
                  "kind": "stat",
                  "target": "morale",
                  "mode": "add",
                  "value": -2,
                  "note": "hours.morale"
                }
              ]
            },
            {
              "id": "streamline_menu",
              "labelKey": "option.saturday_rush.streamline_menu",
              "tradeoffs": [
                "capacity_up",
                "menu_choice_down"
              ],
              "effects": [
                {
                  "kind": "stat",
                  "target": "throughput",
                  "mode": "multiply",
                  "value": 1.08,
                  "delay": 1,
                  "note": "menu.faster"
                },
                {
                  "kind": "stat",
                  "target": "loyalty",
                  "mode": "add",
                  "value": -1.5,
                  "note": "menu.fewer_choices"
                }
              ]
            },
            {
              "id": "do_nothing",
              "labelKey": "option.saturday_rush.do_nothing",
              "tradeoffs": [
                "wait_times_up",
                "lost_sales_risk"
              ],
              "effects": []
            }
          ]
        },
        {
          "id": "barista_raise",
          "version": 1,
          "category": "employee",
          "severity": "watch",
          "titleKey": "event.barista_raise.title",
          "summaryKey": "event.barista_raise.summary",
          "preconditions": [
            {
              "stat": "periodIndex",
              "op": ">=",
              "value": 3
            }
          ],
          "baseProbability": 0.1,
          "modifiers": [
            {
              "when": {
                "stat": "utilization",
                "op": ">=",
                "value": 0.9
              },
              "multiplier": 2.5
            },
            {
              "when": {
                "stat": "morale",
                "op": "<=",
                "value": 55
              },
              "multiplier": 2
            }
          ],
          "cooldownPeriods": 0,
          "maxOccurrences": 1,
          "expiresAfter": 2,
          "defaultOptionId": "decline",
          "options": [
            {
              "id": "grant",
              "labelKey": "option.barista_raise.grant",
              "tradeoffs": [
                "labor_cost_up",
                "morale_up"
              ],
              "effects": [
                {
                  "kind": "stat",
                  "target": "wage",
                  "mode": "multiply",
                  "value": 1.08,
                  "note": "pay.raise_full"
                },
                {
                  "kind": "stat",
                  "target": "morale",
                  "mode": "add",
                  "value": {
                    "min": 4,
                    "max": 6
                  },
                  "note": "pay.morale_boost"
                }
              ]
            },
            {
              "id": "partial",
              "labelKey": "option.barista_raise.partial",
              "tradeoffs": [
                "labor_cost_up_small",
                "morale_slightly_up"
              ],
              "effects": [
                {
                  "kind": "stat",
                  "target": "wage",
                  "mode": "multiply",
                  "value": 1.04,
                  "note": "pay.raise_partial"
                },
                {
                  "kind": "stat",
                  "target": "morale",
                  "mode": "add",
                  "value": {
                    "min": 1,
                    "max": 2
                  },
                  "note": "pay.morale_small"
                }
              ]
            },
            {
              "id": "decline",
              "labelKey": "option.barista_raise.decline",
              "tradeoffs": [
                "labor_cost_flat",
                "morale_down",
                "turnover_risk"
              ],
              "effects": [
                {
                  "kind": "stat",
                  "target": "morale",
                  "mode": "add",
                  "value": {
                    "min": -5,
                    "max": -3
                  },
                  "note": "pay.morale_hit"
                },
                {
                  "kind": "stat",
                  "target": "employees",
                  "mode": "add",
                  "value": {
                    "min": -1,
                    "max": 0
                  },
                  "note": "pay.turnover",
                  "delay": 2
                }
              ]
            },
            {
              "id": "schedule_perks",
              "labelKey": "option.barista_raise.schedule_perks",
              "tradeoffs": [
                "morale_up",
                "flexibility_cost"
              ],
              "effects": [
                {
                  "kind": "stat",
                  "target": "morale",
                  "mode": "add",
                  "value": {
                    "min": 2,
                    "max": 3
                  },
                  "note": "pay.morale_perks"
                },
                {
                  "kind": "stat",
                  "target": "throughput",
                  "mode": "multiply",
                  "value": 0.98,
                  "note": "pay.flexible_schedules"
                }
              ]
            }
          ]
        },
        {
          "id": "competitor_promo",
          "version": 1,
          "category": "market",
          "severity": "important",
          "titleKey": "event.competitor_promo.title",
          "summaryKey": "event.competitor_promo.summary",
          "preconditions": [
            {
              "stat": "periodIndex",
              "op": ">=",
              "value": 4
            }
          ],
          "baseProbability": 0.1,
          "modifiers": [
            {
              "when": {
                "stat": "reputation",
                "op": "<=",
                "value": 45
              },
              "multiplier": 1.5
            }
          ],
          "cooldownPeriods": 0,
          "maxOccurrences": 1,
          "expiresAfter": 1,
          "defaultOptionId": "ignore",
          "onRaise": [
            {
              "kind": "demand_mod",
              "factor": {
                "min": 0.88,
                "max": 0.95
              },
              "duration": 6,
              "note": "competitor.promo"
            }
          ],
          "options": [
            {
              "id": "match_price",
              "labelKey": "option.competitor_promo.match_price",
              "tradeoffs": [
                "customers_protected",
                "margin_down"
              ],
              "effects": [
                {
                  "kind": "stat",
                  "target": "price",
                  "mode": "multiply",
                  "value": 0.9,
                  "note": "pricing.match_competitor"
                }
              ]
            },
            {
              "id": "loyalty_offer",
              "labelKey": "option.competitor_promo.loyalty_offer",
              "tradeoffs": [
                "loyalty_up",
                "upfront_cost"
              ],
              "effects": [
                {
                  "kind": "expense",
                  "amount": 25000,
                  "note": "offer.cost"
                },
                {
                  "kind": "stat",
                  "target": "loyalty",
                  "mode": "add",
                  "value": {
                    "min": 4,
                    "max": 7
                  },
                  "note": "offer.loyalty",
                  "delay": 1
                }
              ]
            },
            {
              "id": "differentiate_quality",
              "labelKey": "option.competitor_promo.differentiate_quality",
              "tradeoffs": [
                "reputation_up",
                "cost_up",
                "price_up_slightly"
              ],
              "effects": [
                {
                  "kind": "stat",
                  "target": "ingredientCost",
                  "mode": "multiply",
                  "value": 1.06,
                  "note": "quality.better_beans"
                },
                {
                  "kind": "stat",
                  "target": "price",
                  "mode": "multiply",
                  "value": 1.03,
                  "note": "pricing.premium"
                },
                {
                  "kind": "stat",
                  "target": "reputation",
                  "mode": "add",
                  "value": {
                    "min": 2,
                    "max": 4
                  },
                  "note": "quality.reputation",
                  "delay": 2
                }
              ]
            },
            {
              "id": "ignore",
              "labelKey": "option.competitor_promo.ignore",
              "tradeoffs": [
                "traffic_down",
                "margin_kept"
              ],
              "effects": []
            }
          ]
        },
        {
          "id": "catering_order",
          "version": 1,
          "category": "opportunity",
          "severity": "watch",
          "titleKey": "event.catering_order.title",
          "summaryKey": "event.catering_order.summary",
          "preconditions": [
            {
              "stat": "periodIndex",
              "op": ">=",
              "value": 3
            }
          ],
          "baseProbability": 0,
          "modifiers": [],
          "cooldownPeriods": 0,
          "maxOccurrences": 1,
          "guaranteedAt": 4,
          "expiresAfter": 1,
          "defaultOptionId": "decline",
          "options": [
            {
              "id": "accept_full",
              "labelKey": "option.catering_order.accept_full",
              "tradeoffs": [
                "profit_up",
                "cash_tied_up",
                "team_strain"
              ],
              "effects": [
                {
                  "kind": "sale",
                  "revenue": {
                    "min": 910000,
                    "max": 1020000
                  },
                  "note": "catering.full_order",
                  "cost": {
                    "min": 550000,
                    "max": 600000
                  },
                  "cashDelay": 4
                },
                {
                  "kind": "stat",
                  "target": "morale",
                  "mode": "add",
                  "value": {
                    "min": -2,
                    "max": -1
                  },
                  "note": "catering.team_strain"
                }
              ]
            },
            {
              "id": "accept_with_deposit",
              "labelKey": "option.catering_order.accept_with_deposit",
              "tradeoffs": [
                "profit_up_smaller",
                "less_cash_tied_up",
                "team_strain_small"
              ],
              "effects": [
                {
                  "kind": "sale",
                  "revenue": 300000,
                  "note": "catering.deposit",
                  "cost": 210000
                },
                {
                  "kind": "sale",
                  "revenue": 300000,
                  "note": "catering.balance",
                  "cost": 180000,
                  "cashDelay": 4
                },
                {
                  "kind": "stat",
                  "target": "morale",
                  "mode": "add",
                  "value": -1,
                  "note": "catering.team_strain_small"
                }
              ]
            },
            {
              "id": "partial",
              "labelKey": "option.catering_order.partial",
              "tradeoffs": [
                "profit_up_small",
                "cash_tied_up_small"
              ],
              "effects": [
                {
                  "kind": "sale",
                  "revenue": {
                    "min": 455000,
                    "max": 510000
                  },
                  "note": "catering.partial_order",
                  "cost": {
                    "min": 275000,
                    "max": 300000
                  },
                  "cashDelay": 4
                }
              ]
            },
            {
              "id": "decline",
              "labelKey": "option.catering_order.decline",
              "tradeoffs": [
                "no_risk",
                "opportunity_missed"
              ],
              "effects": []
            }
          ]
        },
        {
          "id": "espresso_breakdown",
          "version": 1,
          "category": "operations",
          "severity": "important",
          "titleKey": "event.espresso_breakdown.title",
          "summaryKey": "event.espresso_breakdown.summary",
          "preconditions": [
            {
              "stat": "periodIndex",
              "op": ">=",
              "value": 3
            }
          ],
          "baseProbability": 0.06,
          "modifiers": [
            {
              "when": {
                "stat": "periodIndex",
                "op": ">=",
                "value": 8
              },
              "multiplier": 2
            }
          ],
          "cooldownPeriods": 0,
          "maxOccurrences": 1,
          "expiresAfter": 1,
          "defaultOptionId": "limited_menu",
          "options": [
            {
              "id": "repair_now",
              "labelKey": "option.espresso_breakdown.repair_now",
              "tradeoffs": [
                "cost_now",
                "short_disruption"
              ],
              "effects": [
                {
                  "kind": "expense",
                  "amount": {
                    "min": 120000,
                    "max": 185000
                  },
                  "note": "repair.paid"
                },
                {
                  "kind": "demand_mod",
                  "factor": {
                    "min": 0.92,
                    "max": 0.97
                  },
                  "duration": 1,
                  "note": "repair.downtime"
                }
              ]
            },
            {
              "id": "rent_machine",
              "labelKey": "option.espresso_breakdown.rent_machine",
              "tradeoffs": [
                "low_upfront",
                "ongoing_cost"
              ],
              "effects": [
                {
                  "kind": "expense",
                  "amount": 33000,
                  "note": "rental.setup"
                },
                {
                  "kind": "stat",
                  "target": "otherFixed",
                  "mode": "add",
                  "value": 10000,
                  "note": "rental.weekly"
                },
                {
                  "kind": "demand_mod",
                  "factor": {
                    "min": 0.95,
                    "max": 0.99
                  },
                  "duration": 1,
                  "note": "rental.downtime"
                }
              ]
            },
            {
              "id": "buy_new_financed",
              "labelKey": "option.espresso_breakdown.buy_new_financed",
              "tradeoffs": [
                "better_equipment",
                "ongoing_cost",
                "debt"
              ],
              "effects": [
                {
                  "kind": "expense",
                  "amount": 53000,
                  "note": "machine.down_payment"
                },
                {
                  "kind": "stat",
                  "target": "otherFixed",
                  "mode": "add",
                  "value": 12000,
                  "note": "machine.loan_payments"
                },
                {
                  "kind": "stat",
                  "target": "throughput",
                  "mode": "multiply",
                  "value": 1.04,
                  "note": "machine.faster",
                  "delay": 1
                },
                {
                  "kind": "demand_mod",
                  "factor": {
                    "min": 0.92,
                    "max": 0.97
                  },
                  "duration": 1,
                  "note": "machine.downtime"
                }
              ]
            },
            {
              "id": "limited_menu",
              "labelKey": "option.espresso_breakdown.limited_menu",
              "tradeoffs": [
                "sales_down",
                "cheaper_repair_later"
              ],
              "effects": [
                {
                  "kind": "demand_mod",
                  "factor": {
                    "min": 0.86,
                    "max": 0.93
                  },
                  "duration": 3,
                  "note": "limited.sales_drop"
                },
                {
                  "kind": "expense",
                  "amount": {
                    "min": 95000,
                    "max": 130000
                  },
                  "note": "limited.repair_later",
                  "delay": 3
                }
              ]
            }
          ]
        },
        {
          "id": "cold_snap",
          "version": 1,
          "category": "seasonal",
          "severity": "info",
          "titleKey": "event.cold_snap.title",
          "summaryKey": "event.cold_snap.summary",
          "preconditions": [
            {
              "stat": "periodIndex",
              "op": ">=",
              "value": 2
            }
          ],
          "baseProbability": 0.1,
          "modifiers": [],
          "cooldownPeriods": 0,
          "maxOccurrences": 1,
          "expiresAfter": 1,
          "defaultOptionId": "do_nothing",
          "onRaise": [
            {
              "kind": "demand_mod",
              "factor": {
                "min": 0.92,
                "max": 0.98
              },
              "duration": 3,
              "note": "weather.fewer_walk_ins"
            }
          ],
          "options": [
            {
              "id": "promote_hot_drinks",
              "labelKey": "option.cold_snap.promote_hot_drinks",
              "tradeoffs": [
                "traffic_recovers",
                "upfront_cost"
              ],
              "effects": [
                {
                  "kind": "expense",
                  "amount": 20000,
                  "note": "promo.hot_drinks_cost"
                },
                {
                  "kind": "demand_mod",
                  "factor": {
                    "min": 1.04,
                    "max": 1.09
                  },
                  "duration": 3,
                  "note": "promo.hot_drinks_demand"
                }
              ]
            },
            {
              "id": "warm_up_the_shop",
              "labelKey": "option.cold_snap.warm_up_the_shop",
              "tradeoffs": [
                "reputation_up_later",
                "upfront_cost"
              ],
              "effects": [
                {
                  "kind": "expense",
                  "amount": 30000,
                  "note": "comfort.heaters_cost"
                },
                {
                  "kind": "stat",
                  "target": "reputation",
                  "mode": "add",
                  "value": {
                    "min": 1,
                    "max": 3
                  },
                  "note": "comfort.reputation",
                  "delay": 1
                }
              ]
            },
            {
              "id": "do_nothing",
              "labelKey": "option.cold_snap.do_nothing",
              "tradeoffs": [
                "traffic_down",
                "no_cost"
              ],
              "effects": []
            }
          ]
        },
        {
          "id": "viral_review",
          "version": 1,
          "category": "customer",
          "severity": "important",
          "titleKey": "event.viral_review.title",
          "summaryKey": "event.viral_review.summary",
          "preconditions": [
            {
              "stat": "periodIndex",
              "op": ">=",
              "value": 3
            }
          ],
          "baseProbability": 0.06,
          "modifiers": [
            {
              "when": {
                "stat": "waitMinutes",
                "op": ">=",
                "value": 5
              },
              "multiplier": 4
            }
          ],
          "cooldownPeriods": 0,
          "maxOccurrences": 1,
          "expiresAfter": 1,
          "defaultOptionId": "ignore",
          "onRaise": [
            {
              "kind": "stat",
              "target": "reputation",
              "mode": "add",
              "value": {
                "min": -8,
                "max": -4
              },
              "note": "review.reputation_hit"
            },
            {
              "kind": "demand_mod",
              "factor": {
                "min": 0.93,
                "max": 0.97
              },
              "duration": 2,
              "note": "review.fewer_new_customers"
            }
          ],
          "options": [
            {
              "id": "respond_publicly",
              "labelKey": "option.viral_review.respond_publicly",
              "tradeoffs": [
                "reputation_recovers",
                "staff_time",
                "slow"
              ],
              "effects": [
                {
                  "kind": "expense",
                  "amount": 4500,
                  "note": "review.reply_staff_time"
                },
                {
                  "kind": "stat",
                  "target": "reputation",
                  "mode": "add",
                  "value": {
                    "min": 2,
                    "max": 4
                  },
                  "note": "review.public_reply",
                  "delay": 1
                },
                {
                  "kind": "stat",
                  "target": "loyalty",
                  "mode": "add",
                  "value": 1,
                  "note": "review.public_reply_loyalty",
                  "delay": 1
                }
              ]
            },
            {
              "id": "offer_promotion",
              "labelKey": "option.viral_review.offer_promotion",
              "tradeoffs": [
                "reputation_recovers",
                "upfront_cost",
                "traffic_up_briefly"
              ],
              "effects": [
                {
                  "kind": "expense",
                  "amount": 18000,
                  "note": "review.promotion_cost"
                },
                {
                  "kind": "stat",
                  "target": "reputation",
                  "mode": "add",
                  "value": {
                    "min": 3,
                    "max": 5
                  },
                  "note": "review.promotion_goodwill",
                  "delay": 1
                },
                {
                  "kind": "demand_mod",
                  "factor": {
                    "min": 1.03,
                    "max": 1.07
                  },
                  "duration": 2,
                  "note": "review.promotion_traffic"
                }
              ]
            },
            {
              "id": "improve_service",
              "labelKey": "option.viral_review.improve_service",
              "tradeoffs": [
                "capacity_up_later",
                "upfront_cost",
                "reputation_recovers"
              ],
              "effects": [
                {
                  "kind": "expense",
                  "amount": 55000,
                  "note": "review.training_cost"
                },
                {
                  "kind": "stat",
                  "target": "throughput",
                  "mode": "multiply",
                  "value": 1.05,
                  "note": "review.faster_service",
                  "delay": 2
                },
                {
                  "kind": "stat",
                  "target": "reputation",
                  "mode": "add",
                  "value": {
                    "min": 2,
                    "max": 4
                  },
                  "note": "review.service_reputation",
                  "delay": 2
                }
              ]
            },
            {
              "id": "ignore",
              "labelKey": "option.viral_review.ignore",
              "tradeoffs": [
                "no_cost",
                "reputation_stays_low"
              ],
              "effects": []
            }
          ]
        },
        {
          "id": "slow_week_payroll",
          "version": 1,
          "category": "finance",
          "severity": "important",
          "titleKey": "event.slow_week_payroll.title",
          "summaryKey": "event.slow_week_payroll.summary",
          "preconditions": [
            {
              "stat": "periodIndex",
              "op": ">=",
              "value": 5
            }
          ],
          "baseProbability": 0.1,
          "modifiers": [
            {
              "when": {
                "stat": "cash",
                "op": "<=",
                "value": 1500000
              },
              "multiplier": 2.5
            }
          ],
          "cooldownPeriods": 0,
          "maxOccurrences": 1,
          "guaranteedAt": 9,
          "expiresAfter": 1,
          "defaultOptionId": "wait_it_out",
          "onRaise": [
            {
              "kind": "demand_mod",
              "factor": {
                "min": 0.8,
                "max": 0.9
              },
              "duration": 2,
              "note": "slow.fewer_customers"
            }
          ],
          "options": [
            {
              "id": "cut_hours",
              "labelKey": "option.slow_week_payroll.cut_hours",
              "tradeoffs": [
                "labor_cost_down",
                "capacity_down",
                "morale_down"
              ],
              "effects": [
                {
                  "kind": "stat",
                  "target": "hoursPerEmployee",
                  "mode": "add",
                  "value": -4,
                  "note": "hours.cut"
                },
                {
                  "kind": "stat",
                  "target": "morale",
                  "mode": "add",
                  "value": {
                    "min": -4,
                    "max": -2
                  },
                  "note": "hours.morale_hit"
                }
              ]
            },
            {
              "id": "delay_supplier_payment",
              "labelKey": "option.slow_week_payroll.delay_supplier_payment",
              "tradeoffs": [
                "cash_now",
                "pay_later",
                "supplier_goodwill_risk"
              ],
              "effects": [
                {
                  "kind": "cash",
                  "amount": 55000,
                  "note": "supplier.payment_deferred"
                },
                {
                  "kind": "cash",
                  "amount": -55000,
                  "note": "supplier.payment_made",
                  "delay": 3
                },
                {
                  "kind": "stat",
                  "target": "ingredientCost",
                  "mode": "multiply",
                  "value": 1.02,
                  "note": "supplier.lost_discount"
                }
              ]
            },
            {
              "id": "run_promo",
              "labelKey": "option.slow_week_payroll.run_promo",
              "tradeoffs": [
                "traffic_up",
                "upfront_cost"
              ],
              "effects": [
                {
                  "kind": "expense",
                  "amount": 27000,
                  "note": "promo.cost"
                },
                {
                  "kind": "demand_mod",
                  "factor": {
                    "min": 1.1,
                    "max": 1.18
                  },
                  "duration": 2,
                  "note": "promo.traffic"
                }
              ]
            },
            {
              "id": "wait_it_out",
              "labelKey": "option.slow_week_payroll.wait_it_out",
              "tradeoffs": [
                "no_change",
                "cash_squeezed"
              ],
              "effects": []
            }
          ]
        },
        {
          "id": "loyalty_program",
          "version": 1,
          "category": "opportunity",
          "severity": "info",
          "titleKey": "event.loyalty_program.title",
          "summaryKey": "event.loyalty_program.summary",
          "preconditions": [
            {
              "stat": "periodIndex",
              "op": ">=",
              "value": 4
            },
            {
              "stat": "customers",
              "op": ">=",
              "value": 300
            }
          ],
          "baseProbability": 0.12,
          "modifiers": [],
          "cooldownPeriods": 3,
          "maxOccurrences": 2,
          "expiresAfter": 2,
          "defaultOptionId": "skip",
          "options": [
            {
              "id": "launch",
              "labelKey": "option.loyalty_program.launch",
              "tradeoffs": [
                "retention_up",
                "margin_down",
                "upfront_cost"
              ],
              "effects": [
                {
                  "kind": "expense",
                  "amount": 41000,
                  "note": "loyalty.setup_cost"
                },
                {
                  "kind": "stat",
                  "target": "ingredientCost",
                  "mode": "multiply",
                  "value": 1.025,
                  "note": "loyalty.reward_cost"
                },
                {
                  "kind": "stat",
                  "target": "loyalty",
                  "mode": "add",
                  "value": {
                    "min": 9,
                    "max": 14
                  },
                  "note": "loyalty.retention",
                  "delay": 2
                }
              ]
            },
            {
              "id": "pilot_small",
              "labelKey": "option.loyalty_program.pilot_small",
              "tradeoffs": [
                "retention_up_small",
                "margin_down_small",
                "low_risk"
              ],
              "effects": [
                {
                  "kind": "expense",
                  "amount": 11000,
                  "note": "loyalty.pilot_cost"
                },
                {
                  "kind": "stat",
                  "target": "ingredientCost",
                  "mode": "multiply",
                  "value": 1.01,
                  "note": "loyalty.pilot_reward_cost"
                },
                {
                  "kind": "stat",
                  "target": "loyalty",
                  "mode": "add",
                  "value": {
                    "min": 4,
                    "max": 7
                  },
                  "note": "loyalty.pilot_retention",
                  "delay": 2
                }
              ]
            },
            {
              "id": "skip",
              "labelKey": "option.loyalty_program.skip",
              "tradeoffs": [
                "margin_kept",
                "no_retention_boost"
              ],
              "effects": []
            }
          ]
        }
      ]
    }
  }
] as unknown as readonly {
  business: BusinessType;
  hash: string;
  contentVersion: string;
  model: ModelDefinition;
}[];
