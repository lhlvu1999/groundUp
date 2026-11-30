import { cx } from "../../lib/cx";
import type { TradeoffDirection } from "../../lib/tradeoff";
import { Icon } from "../icons";
import type { IconName } from "../icons";

const DIRECTION_ICON: Partial<Record<TradeoffDirection, IconName>> = {
  up: "up",
  down: "down",
  risk: "risk",
};

/**
 * A qualitative consequence of an option, such as "Margin improves" or "Some customers may
 * leave". Shown before the decision in place of exact numbers (UX_SPEC.md §10).
 *
 * Deliberately neutral in colour: an arrow says which way something moves, never whether
 * that is good, because no option may look "right" or "wrong" (DESIGN_SYSTEM.md §29). The
 * words carry the meaning; the arrow is decoration.
 */
export function TradeoffTag({
  label,
  direction = "none",
}: {
  label: string;
  direction?: TradeoffDirection;
}) {
  const icon = DIRECTION_ICON[direction];
  return (
    <span role="listitem" className={cx("gu-tag", `gu-tag--${direction}`)}>
      {icon ? <Icon name={icon} size={14} /> : null}
      <span>{label}</span>
    </span>
  );
}

export interface TradeoffItem {
  id: string;
  label: string;
  direction?: TradeoffDirection;
}

/** A list of tags. Built from spans so it can sit inside a label or button. */
export function TradeoffTags({ items, id }: { items: readonly TradeoffItem[]; id?: string }) {
  if (items.length === 0) return null;
  return (
    <span className="gu-tags" role="list" aria-label="Trade-offs" {...(id ? { id } : {})}>
      {items.map((item) => (
        <TradeoffTag
          key={item.id}
          label={item.label}
          {...(item.direction ? { direction: item.direction } : {})}
        />
      ))}
    </span>
  );
}
