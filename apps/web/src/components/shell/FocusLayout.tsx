import { useRef } from "react";
import type { ReactNode } from "react";
import { Badge } from "../ui/Badge";

/**
 * A page frame with no navigation, for the screens before a business exists (landing,
 * setting up). Keeps the same skip link, landmarks and one-h1 rule as the main shell.
 */
export function FocusLayout({ children, badge }: { children: ReactNode; badge?: boolean }) {
  const mainRef = useRef<HTMLElement>(null);
  return (
    <div className="gu-focus">
      <a
        className="skip-link"
        href="#main"
        onClick={(event) => {
          event.preventDefault();
          mainRef.current?.focus();
        }}
      >
        Skip to main content
      </a>
      <header className="gu-focus__bar">
        <span className="gu-focus__brand type-title">groundUp</span>
        {badge ? <Badge variant="simulation" /> : null}
      </header>
      <main id="main" ref={mainRef} tabIndex={-1} className="gu-focus__main">
        {children}
      </main>
    </div>
  );
}
