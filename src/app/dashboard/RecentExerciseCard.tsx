"use client";

import { motion } from "framer-motion";
import type { Exercise } from "@/types/exercise";
import { formatRelativeTime } from "@/lib/formatRelativeTime";

type Props = {
  exercise: Exercise;
  onClick: () => void;
};

export function RecentExerciseCard({ exercise, onClick }: Props) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileHover={{ y: -2 }}
      transition={{ duration: 0.15 }}
      className="group flex-shrink-0 w-[200px] paper-card hover-lift rounded-xl overflow-hidden text-left cursor-pointer hover:border-accent/30"
    >
      {/* Thumbnail */}
      <div className="aspect-[4/3] bg-white overflow-hidden">
        {exercise.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={exercise.imageUrl}
            alt={`Illustration of ${exercise.name}`}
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
      </div>

      {/* Meta */}
      <div className="p-3">
        <p className="text-sm font-medium text-ink truncate leading-tight">{exercise.name}</p>
        <p className="mt-0.5 text-[11px] text-ink-muted truncate">
          {exercise.bodyArea}
          {exercise.equipment !== "None" ? ` · ${exercise.equipment}` : ""}
        </p>
        <p className="mt-1 text-[10px] text-ink-muted/60 font-mono">
          {formatRelativeTime(exercise.updatedAt)}
        </p>
      </div>
    </motion.button>
  );
}
