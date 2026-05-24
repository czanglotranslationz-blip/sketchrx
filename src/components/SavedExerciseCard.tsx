"use client";

import { motion } from "framer-motion";
import { getExerciseDisplayStatus } from "@/lib/exerciseDisplayStatus";
import type { Exercise } from "@/types/exercise";
import { ExerciseStatusBadge } from "./ExerciseStatusBadge";

type Props = {
  exercise: Exercise;
  /** Open the read-only preview modal. */
  onOpenPreview: () => void;
  onExportPdf?: () => void;
  exporting?: boolean;
};

const MAX_VISIBLE_TAGS = 2;

export function SavedExerciseCard({
  exercise,
  onOpenPreview,
  onExportPdf,
  exporting,
}: Props) {
  const displayStatus = getExerciseDisplayStatus(exercise);
  const tags = exercise.tags ?? [];
  const visibleTags = tags.slice(0, MAX_VISIBLE_TAGS);
  const extraTagCount = tags.length - visibleTags.length;

  return (
    <motion.article
      whileHover={{ y: -2, scale: 1.01 }}
      whileTap={{ scale: 0.99 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      className="group paper-card rounded-xl overflow-hidden hover:border-accent/30"
    >
      {/* Thumbnail */}
      <div className="relative aspect-[4/3] overflow-hidden bg-[#fffdf7]">
        <button
          type="button"
          onClick={onOpenPreview}
          className="block h-full w-full cursor-zoom-in focus:outline-none focus:ring-2 focus:ring-accent/40 focus:ring-inset"
          aria-label={`Open full preview for ${exercise.name}`}
        >
          {exercise.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={exercise.imageUrl}
              alt={`Illustration of ${exercise.name}`}
              loading="lazy"
              className="h-full w-full object-contain p-2 transition-transform duration-200 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full items-center justify-center">
              <svg width="48" height="48" viewBox="0 0 48 48" fill="none" aria-hidden className="opacity-20">
                <circle cx="24" cy="9" r="5" stroke="currentColor" strokeWidth="1.5" />
                <line x1="24" y1="14" x2="24" y2="30" stroke="currentColor" strokeWidth="1.5" />
                <line x1="24" y1="20" x2="14" y2="28" stroke="currentColor" strokeWidth="1.5" />
                <line x1="24" y1="20" x2="34" y2="28" stroke="currentColor" strokeWidth="1.5" />
                <line x1="24" y1="30" x2="17" y2="43" stroke="currentColor" strokeWidth="1.5" />
                <line x1="24" y1="30" x2="31" y2="43" stroke="currentColor" strokeWidth="1.5" />
              </svg>
            </div>
          )}
        </button>

        {/* Status badge overlaid on thumbnail */}
        <div className="pointer-events-none absolute right-2 top-2">
          <ExerciseStatusBadge status={displayStatus} />
        </div>
      </div>

      {/* Card body */}
      <div className="p-3">
        {/* Title — also opens preview */}
        <button
          type="button"
          onClick={onOpenPreview}
          className="w-full text-left focus:outline-none"
        >
          <p className="truncate font-medium text-sm text-ink">{exercise.name}</p>
          <p className="mt-0.5 text-xs text-ink-muted">
            {exercise.bodyArea}
            {exercise.equipment !== "None" ? ` · ${exercise.equipment}` : ""}
          </p>
          <p className="text-xs text-ink-muted/70">{exercise.style}</p>
        </button>

        {/* Tag chips */}
        {tags.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {visibleTags.map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-border bg-white/70 px-2 py-0.5 text-[11px] text-neutral-500"
              >
                {tag}
              </span>
            ))}
            {extraTagCount > 0 && (
              <span className="rounded-full border border-border bg-white/70 px-2 py-0.5 text-[11px] text-neutral-400">
                +{extraTagCount}
              </span>
            )}
          </div>
        )}

        {/* Actions */}
        {onExportPdf && (
          <button
            type="button"
            disabled={exporting}
            onClick={(e) => {
              e.stopPropagation();
              void onExportPdf();
            }}
            className="mt-2.5 w-full rounded border border-border px-2 py-1.5 text-xs text-ink-muted hover:text-ink hover:bg-paper disabled:opacity-50 transition min-h-11"
          >
            {exporting ? "Preparing…" : "Export PDF"}
          </button>
        )}
      </div>
    </motion.article>
  );
}
