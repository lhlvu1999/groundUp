import type { AnchorHTMLAttributes, ReactNode } from "react";
import { cx } from "../../lib/cx";
import type { ButtonSize, ButtonVariant } from "./Button";

/**
 * A link that looks like a button. Use a real link, not a button, when the action is
 * navigation: it opens in a new tab, shows its destination, and is announced as a link.
 */
export function ButtonLink({
  variant = "primary",
  size = "md",
  fullWidth = false,
  icon,
  className,
  children,
  ...rest
}: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "className"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <a
      className={cx(
        "gu-button",
        `gu-button--${variant}`,
        `gu-button--${size}`,
        fullWidth && "gu-button--full",
        className,
      )}
      {...rest}
    >
      {icon}
      <span>{children}</span>
    </a>
  );
}
