import { handoutLabelForDisplay } from "@/lib/handout-label";
import type { ExerciseProgram, ProgramStatus } from "@/types/program";

export type DisplayStatus =
  | "draft"
  | "approved"
  | "shared"
  | "exported"
  | "archived";

const DISPLAY_LABELS: Record<DisplayStatus, string> = {
  draft: "Draft",
  approved: "Reviewed",
  shared: "Shared",
  exported: "Exported",
  archived: "Archived",
};

const DISPLAY_BADGE_CLASSES: Record<DisplayStatus, string> = {
  draft: "bg-amber-50 text-amber-700 border-amber-200",
  approved: "bg-emerald-50 text-emerald-800 border-emerald-200",
  shared: "bg-blue-50 text-blue-700 border-blue-200",
  exported: "bg-green-50 text-green-700 border-green-200",
  archived: "bg-gray-100 text-gray-500 border-gray-200",
};

export function getProgramDisplayStatus(
  program: Pick<ExerciseProgram, "status" | "shareEnabled" | "exportedAt">,
): DisplayStatus {
  const s = program.status as ProgramStatus | undefined;
  if (s === "archived") return "archived";
  if (program.shareEnabled) return "shared";
  if (program.exportedAt) return "exported";
  if (s === "shared") return "shared";
  if (s === "approved") return "approved";
  return "draft";
}

export function getDisplayStatusLabel(status: DisplayStatus): string {
  return DISPLAY_LABELS[status];
}

export function getDisplayStatusBadgeClass(status: DisplayStatus): string {
  return DISPLAY_BADGE_CLASSES[status];
}

export function formatProgramContext(
  program: Pick<ExerciseProgram, "metadata" | "patientLabel">,
): string | null {
  const m = program.metadata;
  const parts: string[] = [];

  const label = handoutLabelForDisplay(program.patientLabel);
  if (label) parts.push(label);
  if (m?.focus) parts.push(m.focus);
  if (m?.phase) parts.push(m.phase);

  return parts.length > 0 ? parts.join(" · ") : null;
}
