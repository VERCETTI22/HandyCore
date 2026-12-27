import * as React from "react";

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])';

/**
 * Modal behaviour for a full-screen dialog: page scroll lock, focus trap,
 * Escape, and the phone's Back button, which steps back inside the dialog
 * instead of leaving the site.
 */
export function useDialog(
  isOpen: boolean,
  { onClose, onBack }: { onClose: () => void; onBack: () => void },
) {
  const panelRef = React.useRef<HTMLDivElement>(null);
  const handlers = React.useRef({ onClose, onBack });
  React.useEffect(() => {
    handlers.current = { onClose, onBack };
  });

  // focus moves in on open and returns to the opener on close
  React.useEffect(() => {
    if (!isOpen) return;
    const opener = document.activeElement as HTMLElement | null;
    panelRef.current?.focus({ preventScroll: true });
    return () => opener?.focus?.({ preventScroll: true });
  }, [isOpen]);

  React.useEffect(() => {
    if (!isOpen) return;
    const root = document.documentElement;
    const scrollbar = window.innerWidth - root.clientWidth;
    root.style.overflow = "hidden";
    if (scrollbar > 0) document.body.style.paddingRight = `${scrollbar}px`;
    return () => {
      root.style.overflow = "";
      document.body.style.paddingRight = "";
    };
  }, [isOpen]);

  React.useEffect(() => {
    if (!isOpen) return;
    const pushEntry = () => window.history.pushState({ handycoreDialog: true }, "");
    pushEntry();
    function onPopState() {
      // Back consumed our entry. Put it back so the next press is caught too;
      // if this step was the first one, the cleanup below removes it again.
      pushEntry();
      handlers.current.onBack();
    }
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("popstate", onPopState);
      if (window.history.state?.handycoreDialog) window.history.back();
    };
  }, [isOpen]);

  React.useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      const panel = panelRef.current;
      if (!panel) return;
      if (e.key === "Escape") {
        e.preventDefault();
        handlers.current.onClose();
        return;
      }
      if (e.key !== "Tab") return;
      const nodes = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.offsetParent !== null,
      );
      if (nodes.length === 0) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      const active = document.activeElement;
      const outside = !panel.contains(active) || active === panel;
      if (e.shiftKey && (active === first || outside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !panel.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  return panelRef;
}
