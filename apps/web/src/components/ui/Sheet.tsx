import { useEffect, useId, useRef } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { Icon } from "../icons";

/**
 * A modal dialog: a centred modal on desktop, a bottom sheet on mobile (DESIGN_SYSTEM.md §16).
 * Use it for quick actions, explanations and filtering. Major decisions get full pages.
 *
 * Behaviour (the accessibility baseline for any dialog):
 * - role="dialog" with aria-modal and a label from its title;
 * - focus moves in on open, Tab and Shift+Tab stay inside, Escape closes;
 * - clicking the backdrop closes;
 * - the rest of the page is made inert while it is open, and page scroll is locked;
 * - focus returns to whatever opened it.
 */

const FOCUSABLE = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;

    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const host = hostRef.current;

    // Make everything else inert while open, remembering what we changed.
    const touched: Element[] = [];
    for (const child of Array.from(document.body.children)) {
      if (child !== host && !child.hasAttribute("inert")) {
        child.setAttribute("inert", "");
        touched.push(child);
      }
    }
    document.body.classList.add("has-open-sheet");

    const panel = panelRef.current;
    const focusables = (): HTMLElement[] =>
      panel ? Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)) : [];
    (focusables()[0] ?? panel)?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || !panel) return;
      const items = focusables();
      if (items.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === panel)) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown, true);

    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      for (const element of touched) element.removeAttribute("inert");
      document.body.classList.remove("has-open-sheet");
      opener?.focus();
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div ref={hostRef} className="gu-sheet-host">
      <div className="gu-sheet-backdrop" onClick={() => onCloseRef.current()} aria-hidden="true" />
      <div
        ref={panelRef}
        className="gu-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <div className="gu-sheet__head">
          <h2 id={titleId} className="type-h3">
            {title}
          </h2>
          <button
            type="button"
            className="gu-sheet__close"
            onClick={() => onCloseRef.current()}
            aria-label="Close"
          >
            <Icon name="close" size={20} />
          </button>
        </div>
        <div className="gu-sheet__body">{children}</div>
        {footer ? <div className="gu-sheet__footer">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}
