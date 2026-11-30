import { useRef } from "react";
import type { ReactNode } from "react";
import { cx } from "../../lib/cx";
import { Icon } from "../icons";
import type { IconName } from "../icons";
import { Badge } from "../ui/Badge";

export interface NavItem {
  id: string;
  label: string;
  icon: IconName;
  /** Omit for items that do not exist yet. */
  href?: string;
  disabled?: boolean;
}

/**
 * Primary navigation (PRODUCT_SPEC.md §15). Home, Decisions and Insights are built; the other
 * two are present so the structure is visible, but inert and labelled "coming soon".
 */
export const PRIMARY_NAV: readonly NavItem[] = [
  { id: "home", label: "Home", icon: "home", href: "#/" },
  { id: "business", label: "Business", icon: "business", disabled: true },
  { id: "decisions", label: "Decisions", icon: "decisions", href: "#/decisions" },
  { id: "insights", label: "Insights", icon: "insights", href: "#/insights" },
  { id: "more", label: "More", icon: "more", disabled: true },
];

/**
 * The responsive frame (UX_SPEC.md §3). One navigation markup, restyled by breakpoint:
 *   mobile  (<768)     top app bar + bottom navigation
 *   tablet  (768-1023) icon rail on the left
 *   desktop (>=1024)   240px sidebar with labels
 * One markup keeps the landmarks, order and labels identical at every size.
 */
export function AppShell({
  businessName,
  periodLabel,
  mode,
  nav = PRIMARY_NAV,
  activeId,
  children,
}: {
  businessName: string;
  periodLabel: string;
  mode: "simulation" | "live";
  nav?: readonly NavItem[];
  activeId?: string | undefined;
  children: ReactNode;
}) {
  const mainRef = useRef<HTMLElement>(null);

  return (
    <div className="gu-shell">
      <a
        className="skip-link"
        href="#main"
        onClick={(event) => {
          // The app uses hash routes, so "#main" must not be allowed to navigate.
          event.preventDefault();
          mainRef.current?.focus();
        }}
      >
        Skip to main content
      </a>

      <header className="gu-topbar">
        <div className="gu-topbar__context">
          <p className="gu-topbar__business type-title">{businessName}</p>
          <p className="gu-topbar__period type-small">{periodLabel}</p>
        </div>
        <Badge variant={mode} />
      </header>

      <nav className="gu-nav" aria-label="Primary">
        <p className="gu-nav__brand type-title" aria-hidden="true">
          groundUp
        </p>
        <ul className="gu-nav__list">
          {nav.map((item) => {
            const active = item.id === activeId;
            const inner = (
              <>
                <Icon name={item.icon} size={22} />
                <span className="gu-nav__label">{item.label}</span>
              </>
            );
            return (
              <li key={item.id} className="gu-nav__cell">
                {item.href && !item.disabled ? (
                  <a
                    className={cx("gu-nav__item", active && "is-active")}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                  >
                    {inner}
                  </a>
                ) : (
                  <span className="gu-nav__item is-disabled" aria-disabled="true">
                    {inner}
                    <span className="sr-only"> (coming soon)</span>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </nav>

      <main id="main" ref={mainRef} tabIndex={-1} className="gu-main">
        <div className="gu-main__inner">{children}</div>
      </main>
    </div>
  );
}

/** The h1 of a screen. Every screen has exactly one. */
export function PageHeader({
  title,
  description,
  actions,
  back,
  pageTitle,
}: {
  title: string;
  /** The browser tab and screen reader title, when the heading alone does not say which page. */
  pageTitle?: string;
  description?: string;
  actions?: ReactNode;
  /** A link to the previous step, shown above the title. */
  back?: { href: string; label: string };
}) {
  return (
    <div className="gu-page-header">
      <div className="gu-page-header__text">
        {back ? (
          <a className="gu-back" href={back.href}>
            <Icon name="back" size={18} />
            <span>{back.label}</span>
          </a>
        ) : null}
        <h1 className="type-h1" data-page-title={pageTitle}>
          {title}
        </h1>
        {description ? <p className="type-body muted">{description}</p> : null}
      </div>
      {actions ? <div className="gu-page-header__actions">{actions}</div> : null}
    </div>
  );
}
