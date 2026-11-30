import type { ReactNode } from "react";
import { cx } from "../../lib/cx";

export type BadgeVariant =
  "simulation" | "live" | "new" | "warning" | "high-impact" | "pending" | "resolved";

const DEFAULT_LABEL: Partial<Record<BadgeVariant, string>> = {
  simulation: "Simulation",
  live: "Live",
  new: "New",
  warning: "Warning",
  "high-impact": "High impact",
  pending: "Pending",
  resolved: "Resolved",
};

/**
 * A short status label. The word itself carries the meaning; colour only reinforces it
 * (DESIGN_SYSTEM.md §13, no state by colour alone).
 */
export function Badge({
  variant,
  children,
  className,
}: {
  variant: BadgeVariant;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <span className={cx("gu-badge", `gu-badge--${variant}`, className)}>
      {children ?? DEFAULT_LABEL[variant]}
    </span>
  );
}
