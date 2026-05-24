"use client";

type Props = {
  open: boolean;
  actionLabel: string;
  onReviewNow: () => void;
  onProceedAnyway: () => void;
  onCancel: () => void;
};

export function DraftReviewGateModal({
  open,
  actionLabel,
  onReviewNow,
  onProceedAnyway,
  onCancel,
}: Props) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 px-4">
      <div
        className="w-full max-w-md rounded-xl border border-border bg-paper-elevated p-6 shadow-lg"
        role="dialog"
        aria-modal
        aria-labelledby="draft-gate-title"
      >
        <h2 id="draft-gate-title" className="font-serif text-lg font-semibold text-ink">
          Review this handout first?
        </h2>
        <p className="mt-2 text-sm text-ink-muted leading-relaxed">
          This program is still a draft. Mark it as reviewed before you {actionLabel}, or continue
          anyway if you have already checked the exercises.
        </p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-md border border-border px-4 py-2 text-sm text-ink-muted hover:bg-paper transition"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onProceedAnyway}
            className="rounded-md border border-border px-4 py-2 text-sm font-medium text-ink hover:bg-paper-elevated transition"
          >
            {actionLabel} anyway
          </button>
          <button
            type="button"
            onClick={onReviewNow}
            className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover transition"
          >
            Mark as reviewed
          </button>
        </div>
      </div>
    </div>
  );
}
