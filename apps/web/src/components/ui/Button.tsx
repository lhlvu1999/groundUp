import { forwardRef } from "react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cx } from "../../lib/cx";
import { Icon } from "../icons";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  /** sm is 32px tall but keeps a 44px touch target; md is 44px; lg is 48px. */
  size?: ButtonSize;
  /** Shows a spinner and ignores clicks. The label stays visible. */
  loading?: boolean;
  fullWidth?: boolean;
  icon?: ReactNode;
}

/**
 * Primary is for the one dominant action on a screen (DESIGN_SYSTEM.md §8).
 * Defaults to type="button" so it never submits a form by accident.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = "primary",
    size = "md",
    loading = false,
    fullWidth = false,
    icon,
    className,
    children,
    disabled,
    type = "button",
    ...rest
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx(
        "gu-button",
        `gu-button--${variant}`,
        `gu-button--${size}`,
        fullWidth && "gu-button--full",
        loading && "is-loading",
        className,
      )}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <Icon name="spinner" size={18} className="gu-spin" /> : icon}
      <span>{children}</span>
      {loading ? <span className="sr-only"> Loading</span> : null}
    </button>
  );
});
