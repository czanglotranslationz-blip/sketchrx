"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  getExerciseDisplayStatus,
} from "@/lib/exerciseDisplayStatus";
import {
  canEditExercise,
  exerciseUpdateOptions,
} from "@/lib/exercisePermissions";
import { approveExercise, setExerciseDraft } from "@/lib/firestore";
import { formatRelativeTime } from "@/lib/formatRelativeTime";
import type { Exercise } from "@/types/exercise";
import { ExerciseStatusBadge } from "./ExerciseStatusBadge";

type Props = {
  exercise: Exercise;
  open: boolean;
  onClose: () => void;
  userId: string;
  onEdit: () => void;
  onExportPdf: () => void | Promise<void>;
  exporting: boolean;
  onUpdated: (updated: Exercise) => void;
};

export function ExercisePreviewModal({
  exercise,
  open,
  onClose,
  userId,
  onEdit,
  onExportPdf,
  exporting,
  onUpdated,
}: Props) {
  const [approving, setApproving] = useState(false);
  const [markingDraft, setMarkingDraft] = useState(false);
  const [actionError, setActionError] = useState("");
  const [zoomed, setZoomed] = useState(false);

  const closeRef = useRef<HTMLButtonElement | null>(null);
  const triggerReturnRef = useRef<HTMLElement | null>(null);

  const isOwner = canEditExercise(exercise, userId);
  const writeOptions = exerciseUpdateOptions(exercise);
  const displayStatus = getExerciseDisplayStatus(exercise);
  const isApproved = displayStatus === "approved";

  // Capture the currently focused element so we can restore focus on close.
  useEffect(() => {
    if (open) {
      triggerReturnRef.current = document.activeElement as HTMLElement;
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
    // Slight delay so the dialog is painted before we steal focus.
    const id = setTimeout(() => closeRef.current?.focus(), 30);

    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      clearTimeout(id);
      triggerReturnRef.current?.focus();
    };
  }, [open, onClose]);

  // Reset transient state when a new exercise is previewed.
  useEffect(() => {
    setApproving(false);
    setMarkingDraft(false);
    setActionError("");
    setZoomed(false);
  }, [exercise.id]);

  async function handleApprove() {
    setApproving(true);
    setActionError("");
    try {
      await approveExercise(userId, exercise.id, writeOptions);
      onUpdated({ ...exercise, status: "approved", approved: true });
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Approve failed.");
    } finally {
      setApproving(false);
    }
  }

  async function handleMarkDraft() {
    const confirmed = window.confirm(
      "Mark this exercise as draft? It will be removed from any programs that only show approved exercises.",
    );
    if (!confirmed) return;
    setMarkingDraft(true);
    setActionError("");
    try {
      await setExerciseDraft(userId, exercise.id, writeOptions);
      onUpdated({ ...exercise, status: "draft", approved: false });
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Could not mark as draft.");
    } finally {
      setMarkingDraft(false);
    }
  }

  if (!open) return null;

  const tags = exercise.tags ?? [];

  return (
    <div
      className="fixed inset-0 z-50 bg-neutral-950/40 sm:flex sm:items-center sm:justify-center"
      role="dialog"
      aria-modal="true"
      aria-label={`Preview: ${exercise.name}`}
      onMouseDown={onClose}
    >
      {/* Dialog panel */}
      <div
        className="
          relative flex h-full w-full flex-col bg-white
          sm:h-auto sm:max-h-[90vh] sm:max-w-5xl
          sm:rounded-2xl sm:shadow-2xl sm:border sm:border-border
          overflow-hidden
        "
        onMouseDown={(e) => e.stopPropagation()}
      >
        {/* ── Header ────────────────────────────────────────────────────── */}
        <div className="flex shrink-0 items-center gap-2 border-b border-border bg-paper px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="truncate font-serif text-base font-semibold text-ink sm:text-lg">
              {exercise.name}
            </p>
          </div>
          <ExerciseStatusBadge status={displayStatus} className="shrink-0" />
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="ml-1 flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full border border-border bg-white text-ink-muted shadow-sm transition hover:bg-paper-elevated hover:text-ink focus:outline-none focus:ring-2 focus:ring-accent/40"
            aria-label="Close preview"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
              <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round"/>
            </svg>
          </button>
        </div>

        {/* ── Scrollable body ───────────────────────────────────────────── */}
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto sm:flex-row">

          {/* Image column */}
          <div className="flex shrink-0 items-center justify-center border-b border-border bg-white p-4 sm:w-1/2 sm:border-b-0 sm:border-r">
            {exercise.imageUrl ? (
              <button
                type="button"
                onClick={() => setZoomed((z) => !z)}
                className={`
                  relative w-full overflow-hidden rounded-lg border border-border bg-white
                  transition focus:outline-none focus:ring-2 focus:ring-accent/40
                  ${zoomed ? "cursor-zoom-out" : "cursor-zoom-in"}
                `}
                aria-label={zoomed ? "Zoom out" : "Zoom in"}
                title={zoomed ? "Click to fit" : "Click to zoom"}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={exercise.imageUrl}
                  alt={`Exercise sketch for ${exercise.name}`}
                  className={`
                    mx-auto block object-contain transition-all duration-300
                    ${zoomed
                      ? "max-h-none w-full"
                      : "max-h-[55vh] w-auto sm:max-h-[65vh]"
                    }
                  `}
                />
                {!zoomed && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-2 right-2 rounded-full border border-border bg-white/95 px-2.5 py-0.5 text-xs text-ink-muted shadow-sm"
                  >
                    Tap to zoom
                  </span>
                )}
              </button>
            ) : (
              <div className="flex h-48 w-full items-center justify-center rounded-lg border border-border bg-paper sm:h-64">
                <svg width="56" height="56" viewBox="0 0 48 48" fill="none" aria-hidden className="opacity-20">
                  <circle cx="24" cy="9" r="5" stroke="currentColor" strokeWidth="1.5" />
                  <line x1="24" y1="14" x2="24" y2="30" stroke="currentColor" strokeWidth="1.5" />
                  <line x1="24" y1="20" x2="14" y2="28" stroke="currentColor" strokeWidth="1.5" />
                  <line x1="24" y1="20" x2="34" y2="28" stroke="currentColor" strokeWidth="1.5" />
                  <line x1="24" y1="30" x2="17" y2="43" stroke="currentColor" strokeWidth="1.5" />
                  <line x1="24" y1="30" x2="31" y2="43" stroke="currentColor" strokeWidth="1.5" />
                </svg>
              </div>
            )}
          </div>

          {/* Details column */}
          <div className="flex flex-1 flex-col gap-4 p-5">
            {/* Metadata */}
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm">
              <MetaItem label="Body area" value={exercise.bodyArea} />
              <MetaItem
                label="Equipment"
                value={exercise.equipment !== "None" ? exercise.equipment : "None needed"}
              />
              <MetaItem label="Style" value={exercise.style} />
              <MetaItem
                label="Updated"
                value={formatRelativeTime(exercise.updatedAt)}
              />
              {exercise.sets && <MetaItem label="Sets" value={exercise.sets} />}
              {exercise.reps && <MetaItem label="Reps" value={exercise.reps} />}
              {exercise.frequency && (
                <MetaItem label="Frequency" value={exercise.frequency} />
              )}
            </dl>

            {/* Notes */}
            {exercise.notes && (
              <div>
                <p className="mb-1 text-xs font-medium text-ink">Notes</p>
                <p className="text-sm text-ink-muted leading-relaxed">{exercise.notes}</p>
              </div>
            )}

            {/* Tags */}
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-border bg-white/70 px-2.5 py-0.5 text-xs text-neutral-500"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}

            {/* Program helper */}
            <p className="text-xs italic text-ink-muted">
              Only approved exercises can be added to programs.
            </p>

            {actionError && (
              <p className="text-xs font-medium text-red-600">{actionError}</p>
            )}

            {/* Actions — desktop; hidden on mobile (sticky bar below handles it) */}
            <div className="hidden sm:flex flex-wrap gap-2 border-t border-border pt-4">
              <ActionButtons
                isOwner={isOwner}
                isApproved={isApproved}
                approving={approving}
                markingDraft={markingDraft}
                exporting={exporting}
                onEdit={onEdit}
                onApprove={() => void handleApprove()}
                onMarkDraft={() => void handleMarkDraft()}
                onExportPdf={() => void onExportPdf()}
              />
              {isApproved ? (
                <Link
                  href="/programs"
                  className="rounded-md border border-accent px-4 py-2 text-sm font-medium text-accent hover:bg-accent/5 transition"
                >
                  Add to program
                </Link>
              ) : (
                <span
                  className="rounded-md border border-border px-4 py-2 text-sm text-ink-muted cursor-not-allowed opacity-50"
                  title="Approve this exercise first to add it to a program"
                >
                  Add to program
                </span>
              )}
            </div>
          </div>
        </div>

        {/* ── Mobile sticky action bar ──────────────────────────────────── */}
        <div className="sticky bottom-0 shrink-0 border-t border-border bg-white/95 p-3 sm:hidden">
          <div className="grid grid-cols-2 gap-2">
            <ActionButtons
              isOwner={isOwner}
              isApproved={isApproved}
              approving={approving}
              markingDraft={markingDraft}
              exporting={exporting}
              onEdit={onEdit}
              onApprove={() => void handleApprove()}
              onMarkDraft={() => void handleMarkDraft()}
              onExportPdf={() => void onExportPdf()}
            />
            {isApproved ? (
              <Link
                href="/programs"
                className="col-span-2 rounded-md border border-accent px-4 py-2.5 text-center text-sm font-medium text-accent hover:bg-accent/5 transition"
              >
                Add to program
              </Link>
            ) : (
              <span
                className="col-span-2 rounded-md border border-border px-4 py-2.5 text-center text-sm text-ink-muted opacity-50"
              >
                Add to program (approve first)
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Sub-components ─────────────────────────────────────────────────────────────

function MetaItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">{label}</dt>
      <dd className="mt-0.5 text-sm text-ink">{value}</dd>
    </div>
  );
}

type ActionButtonsProps = {
  isOwner: boolean;
  isApproved: boolean;
  approving: boolean;
  markingDraft: boolean;
  exporting: boolean;
  onEdit: () => void;
  onApprove: () => void;
  onMarkDraft: () => void;
  onExportPdf: () => void;
};

function ActionButtons({
  isOwner,
  isApproved,
  approving,
  markingDraft,
  exporting,
  onEdit,
  onApprove,
  onMarkDraft,
  onExportPdf,
}: ActionButtonsProps) {
  return (
    <>
      {isOwner && (
        <button
          type="button"
          onClick={onEdit}
          className="rounded-md border border-border bg-paper px-4 py-2 text-sm font-medium text-ink hover:bg-paper-elevated transition"
        >
          Edit
        </button>
      )}
      {isOwner && !isApproved && (
        <button
          type="button"
          disabled={approving}
          onClick={onApprove}
          className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-50 transition"
        >
          {approving ? "Approving…" : "Approve"}
        </button>
      )}
      {isOwner && isApproved && (
        <button
          type="button"
          disabled={markingDraft}
          onClick={onMarkDraft}
          className="rounded-md border border-border bg-paper px-4 py-2 text-sm font-medium text-ink-muted hover:text-ink hover:bg-paper-elevated disabled:opacity-50 transition"
        >
          {markingDraft ? "Reverting…" : "Mark as draft"}
        </button>
      )}
      <button
        type="button"
        disabled={exporting}
        onClick={onExportPdf}
        className="rounded-md border border-border bg-paper px-4 py-2 text-sm font-medium text-ink hover:bg-paper-elevated disabled:opacity-50 transition"
      >
        {exporting ? "Preparing…" : "Export PDF"}
      </button>
    </>
  );
}
