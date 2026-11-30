# Business Simulation + Management App — Spec Pack

This folder contains the initial product and design specification for a responsive web application that can operate in two modes:

- **Simulation Mode** — users run a simulated business, experience system-generated events, make their own decisions, and learn from the consequences.
- **Live Business Mode** — users manage a real business using actual business data, while the app applies the same analytics, heuristics, issue detection, and decision-support framework.

## Product principle

**The system creates conditions, detects issues, and explains trade-offs. The user makes the decision.**

## Files

1. `PRODUCT_SPEC.md` — product vision, users, scope, features, business engine, MVP, data model, roadmap.
2. `UX_SPEC.md` — information architecture, responsive layouts, onboarding, simulation flows, live-business flows, screen specifications.
3. `DESIGN_SYSTEM.md` — visual language, tokens, typography, spacing, components, states, charts, accessibility, responsive behavior.

## Suggested build order

1. Build responsive app shell and design-system primitives.
2. Build Simulation Mode with one business type: **Coffee Shop**.
3. Implement the deterministic simulation engine and heuristic engine.
4. Implement event → decision → consequence loop.
5. Add analytics and business-health views.
6. Add Live Business Mode using manual CSV / spreadsheet uploads first.
7. Add integrations later after validating the core product loop.

## Working product names

Temporary names used in the specs:

- **My First Business**
- **Business MRI**
- **Founder OS**

The product name is intentionally not locked yet.
