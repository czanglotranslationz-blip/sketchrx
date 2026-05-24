"use client";

import { useEffect, useRef, useState } from "react";

type ExpandableExerciseImageProps = {
  src: string;
  alt: string;
  title?: string;
  className?: string;
};

export function ExpandableExerciseImage({
  src,
  alt,
  title,
  className = "",
}: ExpandableExerciseImageProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }

    window.addEventListener("keydown", onKeyDown);
    closeRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
      triggerRef.current?.focus();
    };
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        className={`group relative mx-auto block cursor-pointer overflow-hidden rounded-lg border border-border bg-white shadow-sm transition hover:shadow-md focus:outline-none focus:ring-2 focus:ring-accent/40 ${className}`}
        aria-label={`Open larger image for ${title ?? alt}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          className="mx-auto max-h-48 sm:max-h-64 w-auto object-contain p-2"
        />

        {/* "View larger" affordance — always visible on mobile, hover/focus on desktop */}
        <span
          aria-hidden="true"
          className="print:hidden absolute bottom-2 right-2 rounded-full border border-border bg-white/95 px-2.5 py-0.5 text-xs text-ink-muted shadow-sm opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-visible:opacity-100"
        >
          View larger
        </span>
      </button>

      {open && (
        <div
          className="print:hidden fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60"
          role="dialog"
          aria-modal="true"
          aria-label={title ? `Larger image: ${title}` : "Larger exercise image"}
          onMouseDown={() => setOpen(false)}
        >
          <div
            className="relative max-h-[92vh] max-w-[94vw] rounded-2xl bg-paper p-4 shadow-xl overflow-y-auto"
            onMouseDown={(e) => e.stopPropagation()}
          >
            {/* Close button */}
            <button
              ref={closeRef}
              type="button"
              onClick={() => setOpen(false)}
              className="absolute right-3 top-3 z-10 min-h-10 min-w-10 flex items-center justify-center rounded-full border border-border bg-white px-3 py-1 text-sm text-ink-muted shadow-sm hover:bg-paper-elevated hover:text-ink focus:outline-none focus:ring-2 focus:ring-accent/40 transition"
              aria-label="Close larger image"
            >
              ✕
            </button>

            {/* Exercise title */}
            {title && (
              <h2 className="mb-3 pr-14 font-serif text-lg font-semibold text-ink">
                {title}
              </h2>
            )}

            {/* Expanded image */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt={alt}
              className="max-h-[82vh] max-w-[90vw] rounded-lg bg-white object-contain"
            />

            {/* Helper text */}
            <p className="mt-2 text-center text-xs text-ink-muted">
              Click outside or press Escape to close
            </p>
          </div>
        </div>
      )}
    </>
  );
}
