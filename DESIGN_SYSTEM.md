# Design System

## 1. Design Character

The design system should balance:

- business credibility;
- game-like engagement;
- modern fintech clarity;
- friendly educational UX.

The visual tone should be:

**confident, warm, intelligent, calm, progressive**

Avoid:

- childish cartoon UI;
- casino-like gamification;
- overly sterile enterprise UI;
- extreme neon;
- dense spreadsheets as primary interface.

---

# 2. Design Foundations

## 2.1 Color Philosophy

Use a neutral foundation with one distinctive brand accent.

Suggested direction:

- deep navy / charcoal for structure;
- warm off-white for primary surfaces;
- one energetic accent for progress and primary action;
- semantic colors for health and risk.

Do not rely on color alone for status.

## 2.2 Suggested Tokens

These are starter tokens, not final brand colors.

> **Revised in M4.** Measuring the starter tokens against WCAG AA found four defects, each fixed with a new token (see "M4 accessibility tokens" below and `apps/web/src/styles/tokens.css`). The starter values below are kept for reference; use the new tokens in components.

### Neutral

- `--color-bg`: `#F7F7F5`
- `--color-surface`: `#FFFFFF`
- `--color-surface-subtle`: `#F0F1EF`
- `--color-text-primary`: `#171918`
- `--color-text-secondary`: `#616561`
- `--color-border`: `#E2E4E1`
- `--color-nav`: `#111817`

### Brand

- `--color-brand`: `#5B6CFF`
- `--color-brand-hover`: `#4E5BE0`
- `--color-brand-subtle`: `#EEF0FF`

### Semantic

- `--color-success`: `#2E8B57`
- `--color-warning`: `#B7791F`
- `--color-danger`: `#C2413B`
- `--color-info`: `#2563A6`

Use tints for backgrounds rather than full-strength fills.

### M4 accessibility tokens

| Problem in the starter tokens | Measured | Fix |
|---|---|---|
| White text on `--color-brand` (`#5B6CFF`), including the primary button | 4.17:1 (needs 4.5) | `--color-brand-strong` `#4E5BE0` (5.4:1) for filled controls. `--color-brand` is now for decorative fills only |
| `--color-success` and `--color-warning` as text on white | 4.25:1 and 3.64:1 | `--color-success-text` `#1E6B43`, `--color-warning-text` `#7A4F08`, each with a `-subtle` background |
| `--color-danger` and `--color-info` as text | pass (5.1, 6.2) | Added `-text` and `-subtle` variants for consistency |
| `--color-border` (`#E2E4E1`) on form controls | 1.19:1 (needs 3:1) | `--color-border-strong` `#8A8F8A` (3.3:1) for input, segmented-control and selectable-card edges. `--color-border` stays for decorative card borders |

Brand text on tints uses `--color-brand-text` `#3A45B8`. The focus ring uses `--color-brand-strong`. These ratios are enforced by `apps/web/src/styles/tokens.test.ts`, which reads the real CSS, so a token change that breaks AA fails the build.

---

# 3. Typography

## Recommended font direction

Use a highly readable sans-serif.

Possible families:

- Inter
- Geist
- Manrope
- system UI

## Type scale

### Display

- 40 / 48
- weight 700

### H1

- 32 / 40
- weight 700

### H2

- 24 / 32
- weight 650–700

### H3

- 20 / 28
- weight 650

### Title

- 16 / 24
- weight 600

### Body

- 16 / 24
- weight 400

### Small

- 14 / 20
- weight 400

### Caption

- 12 / 16
- weight 500

### KPI

- 32–48
- weight 700

On mobile:

- reduce Display and H1 by one scale step.

---

# 4. Spacing

Use an 8px base system.

Tokens:

- `space-1`: 4
- `space-2`: 8
- `space-3`: 12
- `space-4`: 16
- `space-5`: 24
- `space-6`: 32
- `space-7`: 40
- `space-8`: 48
- `space-9`: 64

Primary card padding:

- mobile: 16
- tablet: 20
- desktop: 24

---

# 5. Radius

Recommended:

- small controls: 8px
- input / button: 10px
- card: 16px
- large panel / modal: 20px
- pill: 999px

The product should feel soft but not toy-like.

---

# 6. Elevation

Prefer subtle borders over heavy shadows.

### Level 0

No shadow.

### Level 1

Cards:

`0 1px 2px rgba(0,0,0,0.04)`

### Level 2

Floating panels / menus:

`0 8px 24px rgba(0,0,0,0.08)`

### Level 3

Modal:

`0 16px 40px rgba(0,0,0,0.12)`

---

# 7. Grid

## Desktop

12-column grid.

- max content width: 1280px;
- gutter: 24px;
- outer padding: 32px.

## Tablet

8-column grid.

- gutter: 20px;
- outer padding: 24px.

## Mobile

4-column grid.

- gutter: 16px;
- outer padding: 16px.

---

# 8. Core Components

## Button

Variants:

- Primary
- Secondary
- Ghost
- Danger

Sizes:

- Small: 32px tall, with an invisible hit area that makes the touch target 44px
- Medium: 44px (was 40px: raised so it meets the 44px target on its own)
- Large: 48px

Minimum touch target:

44px.

### Primary

Use for the dominant action.

Example:

**Start Simulation**

### Secondary

Use for alternatives.

### Ghost

Use for low-priority action.

---

# 9. Card

Cards are the main surface.

Variants:

- Standard
- Metric
- Event
- Decision Option
- Health
- Goal
- Achievement

## Standard Card

Contains:

- optional icon;
- title;
- body;
- footer action.

## Event Card

Contains:

- severity;
- category;
- title;
- short summary;
- impact;
- CTA.

Example:

**Supplier price +11%**

Impact:

**-$780/month**

CTA:

**Review**

---

# 10. Metric Card

Structure:

- label;
- value;
- change;
- optional sparkline.

Example:

**Revenue**

$22.8k

↑ 12%

Do not overuse charts inside every metric.

---

# 11. Health Status

Use:

- label;
- status text;
- icon;
- semantic color.

Example:

**Profitability**

Improving

Do not show only a colored dot.

---

# 12. Progress

Use progress bars for:

- business health;
- monthly goals;
- founder progress;
- simulation milestones.

Avoid turning every metric into progress.

---

# 13. Badge

Variants:

- Simulation
- Live
- New
- Warning
- High Impact
- Pending
- Resolved

Examples:

`SIMULATION`

`LIVE`

`HIGH IMPACT`

---

# 14. Input

Standard input fields:

- 44–48px height;
- clear label;
- helper text;
- error below field;
- visible focus state.

Never rely on placeholder as label.

---

# 15. Select / Dropdown

Use native-like select behavior.

Mobile:

prefer full-screen sheet for complex options.

---

# 16. Modal / Sheet

Desktop:

centered modal.

Mobile:

bottom sheet or full screen.

Use for:

- quick actions;
- explanations;
- filtering.

Do not use for major decision workflows.

Major decisions should get full pages.

---

# 17. Navigation

## Desktop Sidebar

Width:

240px.

Sections:

- Home
- Business
- Decisions
- Insights
- More

Bottom:

- business switcher;
- profile.

## Mobile Bottom Navigation

5 items maximum.

- Home
- Business
- Decisions
- Insights
- More

---

# 18. Top Bar

Desktop:

- page title;
- simulation/live badge;
- business selector;
- current period;
- account menu.

Mobile:

- business name;
- period;
- compact action menu.

---

# 19. Iconography

Use a single icon family.

Possible:

- Lucide
- Phosphor

Style:

- 1.5–2px stroke;
- rounded;
- simple;
- consistent.

Avoid emoji as core UI icons.

Emoji may be used sparingly in simulation event copy.

---

# 20. Charts

Use charts only when they answer a question.

## Preferred

- line chart;
- bar chart;
- stacked bar;
- simple donut only where composition matters.

Avoid:

- 3D charts;
- gauges;
- radar charts as primary analytics;
- decorative charts.

## Chart requirements

Every chart should include:

- title;
- date range;
- units;
- text summary;
- accessible tooltip.

---

# 21. Status Language

Use human language.

Bad:

> KPI deviation detected.

Better:

> Labor cost is increasing faster than sales.

Bad:

> Negative cash variance.

Better:

> Your cash balance is falling even though the business is profitable.

---

# 22. Motion

Motion should reinforce:

- progress;
- state change;
- consequence.

Use:

- 150–250ms for standard transitions;
- 300–500ms for important simulation transitions.

Examples:

- progress update;
- card expand;
- consequence reveal;
- month advancement.

Avoid excessive celebratory motion.

---

# 23. Simulation Visual Layer

Simulation Mode can use more expressive visual elements.

Possible:

- small business illustration;
- environment progression;
- seasonal background accents;
- achievement visuals.

But core analytics should remain consistent with Live Mode.

---

# 24. Live Business Visual Layer

Live Mode should feel slightly more professional.

Differences:

- less decorative illustration;
- stronger data emphasis;
- `LIVE` badge;
- more contextual date ranges.

The structure should remain identical.

---

# 25. Responsive Component Rules

## Cards

Desktop:

may align in rows.

Mobile:

stack vertically.

## Multi-column panels

Desktop:

2–3 columns.

Tablet:

2 columns.

Mobile:

1 column.

## Side panels

Desktop:

right rail.

Mobile:

move below primary content.

## Tables

Mobile:

convert to cards.

## Charts

Mobile:

show fewer labels.

## Decision cards

Mobile:

full-width.

---

# 26. Accessibility Tokens

Minimum:

- focus ring: 2px;
- focus offset: 2px;
- touch targets: 44px;
- text contrast: WCAG AA;
- no color-only states;
- reduced motion support;
- keyboard-operable navigation.

---

# 27. Component Naming

Suggested implementation structure:

```text
components/
  app-shell/
  navigation/
  cards/
    metric-card
    event-card
    health-card
    goal-card
    decision-card
  business/
    business-health
    business-summary
    business-switcher
  decisions/
    decision-option
    tradeoff-tag
    prediction-input
    consequence-summary
    cause-breakdown
    counterfactual-comparison
  charts/
  forms/
  feedback/
    estimate-label
    confidence-indicator
    calculation-sheet
    not-enough-data
    narrative-transition
  profile/
```

---

# 28. Design Tokens Example

```css
:root {
  --color-bg: #f7f7f5;
  --color-surface: #ffffff;
  --color-surface-subtle: #f0f1ef;
  --color-text-primary: #171918;
  --color-text-secondary: #616561;
  --color-border: #e2e4e1;

  --color-brand: #5b6cff;
  --color-brand-hover: #4e5be0;
  --color-brand-subtle: #eef0ff;

  --color-success: #2e8b57;
  --color-warning: #b7791f;
  --color-danger: #c2413b;
  --color-info: #2563a6;

  --radius-sm: 8px;
  --radius-md: 10px;
  --radius-card: 16px;
  --radius-lg: 20px;

  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 24px;
  --space-6: 32px;
  --space-7: 40px;
  --space-8: 48px;
  --space-9: 64px;
}
```

---

# 29. Decision and Learning Components

These support the predict, decide, understand, reflect loop and the "honest uncertainty" principle (see `UX_SPEC.md` §2.6).

## Trade-off Tag

Qualitative tag on a decision option ("Margin ↑", "Demand risk").

- Pill with icon and text.
- Neutral or info tint only. Never green/red, because options must not look "right" or "wrong".
- Arrows and words carry meaning, not color.

## Prediction Input

"What do you expect to happen?" control.

- Segmented control (three states per metric) with a visible Skip action.
- Each segment is at least 44px high and keyboard operable.
- Choice is announced to screen readers ("Profit: higher").

## Cause Breakdown

Lists the drivers behind a change, from the causal trace.

- Row: driver label, signed value, small diverging bar.
- Sorted by magnitude; show the top 3 with "Show all".
- Direction is conveyed by sign and icon in addition to color.
- Provide a text summary ("Customers fell 9%, mostly because of the higher latte price").

## Estimate Label and Confidence Indicator

- **Estimate label:** text "Estimate" plus the basis ("based on the last 4 weeks"), shown wherever a projected figure appears.
- **Confidence indicator:** text level (Low / Medium / High) with a simple 3-step icon and an info affordance that explains why.
- Never conveyed by color alone.

## Calculation Sheet

"How is this calculated?" panel for health scores and findings.

- Bottom sheet on mobile, centered modal on desktop (allowed here because it is explanatory, not a major decision).
- Contains inputs with values, weights, and any cap that applies.

## Not Enough Data State

Placeholder used when a score or check cannot run.

- Dashed border, muted surface.
- Message says what is missing and offers an action to add it.
- Never shows a score or number in its place.

## Counterfactual Comparison

Two-column "You chose / If you had chosen" view.

- The hypothetical side uses a dashed border and a "What if" badge so it is never mistaken for actual results.
- Shown only after the outcome of the real decision.

## Narrative Transition

Short full-width text transition for time advancing ("A week passes...").

- 300–500ms, respects reduced-motion (instant swap with no animation).

---

# 29a. Implemented Components (M4)

Built in `apps/web/src/components/`, shown on the design kit page (`#/kit`), and tested with a real DOM, axe, and keyboard interaction.

| Group | Components |
|-------|-----------|
| Primitives | Button, ButtonLink, Badge, Progress, TextField, SelectField, Sheet (modal on desktop, bottom sheet on mobile) |
| Cards | Card, MetricCard, EventCard, DecisionOptionCard and DecisionOptionGroup, HealthCard |
| Learning | TradeoffTag and TradeoffTags, PredictionInput, CauseBreakdown, NarrativeTransition |
| Shell | AppShell (landmarks, skip link, one navigation markup restyled per breakpoint), PageHeader |

Not yet built (Stage 1 or later): Estimate label, Confidence indicator, Calculation sheet, Not-enough-data state, Counterfactual comparison.

**Rules the code enforces**

- **Heading levels are a required prop** wherever a component renders a heading (Card with a title, EventCard, PredictionInput, CauseBreakdown). A default is wrong on half the pages, and a skipped level (an h1 followed by an h3) fails the heading-order rule. This was found by axe on the real placeholder pages, not in theory.
- **State is never colour alone.** Selected options and segments show a check and a heavier border; health shows words plus an icon; trade-off tags and cause bars are neutral in colour (an arrow shows direction, never good or bad).
- **Accessible names do not depend on whitespace.** Hidden text such as `<span class="sr-only"> prediction</span>` produced the name "Skipprediction" because name computation trims whitespace at element boundaries. Use `aria-label` (containing the visible text) instead.
- **Layouts that live in cards use container queries**, not viewport media queries, so a component looks right in whatever width it is given (the cause breakdown rows).
- **Dialogs** trap focus, close with Escape, make the page behind inert, lock scroll, and return focus to the opener.
- **Reduced motion** is honoured from the OS setting, and can be forced by the app (`<html data-motion="reduce">`) for testing. Transitions use `--motion-*` tokens, never hard-coded durations.
- **Touch targets:** every interactive control is at least 44px tall; a test reads the stylesheets to check it.

# 30. Design QA Checklist

Before approving a screen:

- Is the primary action obvious?
- Does the user know what changed?
- Does the user know why it matters?
- Is jargon explained?
- Is there too much data?
- Does the mobile version still work?
- Can the screen be used by keyboard?
- Are status changes understandable without color?
- Does Simulation Mode still feel credible?
- Does Live Mode still feel approachable?
- Is every projected number labeled as an estimate, with its basis?
- Does any option look "better" because of its color or position?
- Is a hypothetical (counterfactual) ever mistakable for a real result?
