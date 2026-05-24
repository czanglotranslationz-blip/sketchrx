"use client";

import {
  type ExerciseDisplayStatus,
  STATUS_BADGE_CLASSES,
  STATUS_LABELS,
} from "@/lib/exerciseDisplayStatus";

type Props = {
  status: ExerciseDisplayStatus;
  className?: string;
};

export function ExerciseStatusBadge({ status, className = "" }: Props) {
  const { bg, text, border } = STATUS_BADGE_CLASSES[status];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium leading-none ${bg} ${text} ${border} ${className}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}
