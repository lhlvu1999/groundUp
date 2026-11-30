import type { Cents } from "@groundup/engine";

export interface BudgetOption {
  id: "hard" | "normal" | "easy";
  label: string;
  startingCash: Cents;
}

/** Starting budgets (UX_SPEC.md §6, step 3). Amounts are cents. */
export const budgets: readonly BudgetOption[] = [
  { id: "hard", label: "Hard", startingCash: 2_500_000 },
  { id: "normal", label: "Normal", startingCash: 5_000_000 },
  { id: "easy", label: "Easy", startingCash: 10_000_000 },
];
