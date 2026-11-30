import { useId } from "react";
import { cx } from "../../lib/cx";
import { REFLECT_CHOICES } from "../../lib/game";
import type { ReflectChoice } from "../../lib/game";
import { Icon } from "../icons";

/**
 * "Would you do anything differently?" (UX_SPEC.md §11). Optional, quick, and never graded:
 * five neutral chips in a radio group, so it works by keyboard and screen reader.
 */
export function ReflectChips({
  legend = "Would you do anything differently?",
  value,
  onChange,
}: {
  legend?: string;
  value: ReflectChoice | undefined;
  onChange: (choice: ReflectChoice) => void;
}) {
  const name = useId();
  return (
    <fieldset className="gu-reflect">
      <legend className="type-small gu-reflect__legend">{legend}</legend>
      <div className="gu-chips">
        {REFLECT_CHOICES.map((choice) => {
          const selected = value === choice.value;
          return (
            <label key={choice.value} className={cx("gu-chip", selected && "is-selected")}>
              <input
                className="gu-chip__input"
                type="radio"
                name={name}
                value={choice.value}
                checked={selected}
                onChange={() => onChange(choice.value)}
              />
              <span className="gu-chip__face">
                {selected ? <Icon name="check" size={16} /> : null}
                <span>{choice.label}</span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
