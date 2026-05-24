"use client";

import type { ImportRowStatus } from "@/lib/import/types";

const CONFIG: Record<
  ImportRowStatus,
  { label: string; bg: string; text: string; border: string }
> = {
  ready: {
    label: "Ready",
    bg: "bg-green-50",
    text: "text-green-700",
    border: "border-green-200",
  },
  already_exists: {
    label: "Already exists",
    bg: "bg-blue-50",
    text: "text-blue-700",
    border: "border-blue-200",
  },
  missing_image: {
    label: "Missing image",
    bg: "bg-red-50",
    text: "text-red-700",
    border: "border-red-200",
  },
  missing_required: {
    label: "Missing required field",
    bg: "bg-red-50",
    text: "text-red-700",
    border: "border-red-200",
  },
  invalid_image_format: {
    label: "Invalid image format",
    bg: "bg-red-50",
    text: "text-red-700",
    border: "border-red-200",
  },
  duplicate_name: {
    label: "Duplicate name",
    bg: "bg-orange-50",
    text: "text-orange-700",
    border: "border-orange-200",
  },
  imported: {
    label: "Imported",
    bg: "bg-green-50",
    text: "text-green-700",
    border: "border-green-200",
  },
  updated: {
    label: "Updated",
    bg: "bg-blue-50",
    text: "text-blue-700",
    border: "border-blue-200",
  },
  skipped: {
    label: "Skipped",
    bg: "bg-neutral-100",
    text: "text-neutral-600",
    border: "border-neutral-200",
  },
  failed: {
    label: "Failed",
    bg: "bg-red-50",
    text: "text-red-700",
    border: "border-red-200",
  },
};

type Props = {
  status: ImportRowStatus;
  className?: string;
};

export function ImportStatusBadge({ status, className = "" }: Props) {
  const { label, bg, text, border } = CONFIG[status];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium leading-none ${bg} ${text} ${border} ${className}`}
    >
      {label}
    </span>
  );
}
