import { forwardRef, useId } from "react";
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";
import { cx } from "../../lib/cx";
import { Icon } from "../icons";

/**
 * Form fields (DESIGN_SYSTEM.md §14-15). Every field has a real, visible label (never a
 * placeholder as label), optional helper text, and an error message directly below it that
 * is announced with the field.
 */

interface FieldFrameProps {
  id: string;
  label: string;
  helper?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  children: ReactNode;
}

function FieldFrame({ id, label, helper, error, required, children }: FieldFrameProps) {
  return (
    <div className={cx("gu-field", Boolean(error) && "has-error")}>
      <label className="gu-field__label" htmlFor={id}>
        {label}
        {required ? (
          <span className="gu-field__required" aria-hidden="true">
            {" *"}
          </span>
        ) : null}
      </label>
      {children}
      {helper ? (
        <p id={`${id}-helper`} className="gu-field__helper">
          {helper}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="gu-field__error">
          <Icon name="alert" size={16} />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}

function describedBy(id: string, helper: ReactNode, error: ReactNode): string | undefined {
  const ids = [helper ? `${id}-helper` : null, error ? `${id}-error` : null].filter(Boolean);
  return ids.length > 0 ? ids.join(" ") : undefined;
}

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id"> {
  label: string;
  helper?: ReactNode;
  error?: ReactNode;
  id?: string;
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { label, helper, error, id, className, required, ...rest },
  ref,
) {
  const generated = useId();
  const fieldId = id ?? generated;
  return (
    <FieldFrame id={fieldId} label={label} helper={helper} error={error} required={required}>
      <input
        ref={ref}
        id={fieldId}
        className={cx("gu-input", className)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(fieldId, helper, error)}
        required={required}
        {...rest}
      />
    </FieldFrame>
  );
});

export interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "id"> {
  label: string;
  helper?: ReactNode;
  error?: ReactNode;
  id?: string;
  options: { value: string; label: string }[];
}

export const SelectField = forwardRef<HTMLSelectElement, SelectFieldProps>(function SelectField(
  { label, helper, error, id, className, required, options, ...rest },
  ref,
) {
  const generated = useId();
  const fieldId = id ?? generated;
  return (
    <FieldFrame id={fieldId} label={label} helper={helper} error={error} required={required}>
      <div className="gu-select">
        <select
          ref={ref}
          id={fieldId}
          className={cx("gu-input", className)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(fieldId, helper, error)}
          required={required}
          {...rest}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <Icon name="chevronDown" size={18} className="gu-select__chevron" />
      </div>
    </FieldFrame>
  );
});
