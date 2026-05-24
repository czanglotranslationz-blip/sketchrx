"use client";

import { useEffect, useRef, type ReactNode } from "react";

type Props = {
  open: boolean;
  onClose: () => void;
  /** Accessible label for the dialog */
  label: string;
  children: ReactNode;
  /** Maximum width on sm+ screens (default: max-w-2xl) */
  maxWidthClass?: string;
};

/**
 * Shared modal shell — fullscreen on mobile, centered card on sm+.
 * Handles: body scroll-lock, Escape key, focus management, backdrop click.
 *
 * Usage:
 *   <ModalShell open={open} onClose={onClose} label="Edit exercise">
 *     <ModalShell.Header onClose={onClose}>Title</ModalShell.Header>
 *     <div className="overflow-y-auto p-5 flex-1">…body…</div>
 *     <ModalShell.Footer>…actions…</ModalShell.Footer>
 *   </ModalShell>
 */
export function ModalShell({
  open,
  onClose,
  label,
  children,
  maxWidthClass = "sm:max-w-2xl",
}: Props) {
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (open) {
      triggerRef.current = document.activeElement as HTMLElement;
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    const id = setTimeout(() => closeRef.current?.focus(), 30);

    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      clearTimeout(id);
      triggerRef.current?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-neutral-950/40 sm:flex sm:items-center sm:justify-center"
      role="dialog"
      aria-modal="true"
      aria-label={label}
      onMouseDown={onClose}
    >
      <div
        className={`relative flex h-full w-full flex-col overflow-hidden bg-white sm:h-auto sm:max-h-[90vh] sm:rounded-2xl sm:border sm:border-border sm:shadow-2xl ${maxWidthClass}`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

// ── Compound sub-components ────────────────────────────────────────────────────

type HeaderProps = {
  children: ReactNode;
  onClose: () => void;
};

function Header({ children, onClose }: HeaderProps) {
  return (
    <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-paper px-4 py-3">
      <div className="min-w-0 flex-1 font-serif text-base font-semibold text-ink sm:text-lg">
        {children}
      </div>
      <button
        type="button"
        onClick={onClose}
        className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full border border-border bg-white text-ink-muted shadow-sm transition hover:bg-paper-elevated hover:text-ink focus:outline-none focus:ring-2 focus:ring-accent/40"
        aria-label="Close"
      >
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
          <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}

type FooterProps = {
  children: ReactNode;
};

function Footer({ children }: FooterProps) {
  return (
    <div className="sticky bottom-0 shrink-0 border-t border-border bg-white/95 px-4 py-3">
      {children}
    </div>
  );
}

ModalShell.Header = Header;
ModalShell.Footer = Footer;
