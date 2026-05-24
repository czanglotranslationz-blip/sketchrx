import type { Exercise } from "@/types/exercise";

export type ExerciseDisplayStatus = "approved" | "draft" | "needs_review";

/**
 * Derives a display-level status from an exercise document.
 *
 * "needs_review" is a display-only heuristic (no dedicated Firestore value yet):
 * exercises that have safety flags but have not been reviewed by a clinician are
 * surfaced as needing review so they stand out in the library.
 */
export function getExerciseDisplayStatus(ex: Exercise): ExerciseDisplayStatus {
  if (ex.status === "approved" || ex.approved) return "approved";
  if (ex.safety && !ex.safety.reviewedByClinician) return "needs_review";
  return "draft";
}

/**
 * Returns true when `ex` should be included for the given tag filter value.
 *
 * Forgiving matching: checks tags array, folder, and as a last resort the
 * body-area label so legacy exercises without tags still appear in sensible
 * tag-filter results.
 */
export function exerciseMatchesTagFilter(ex: Exercise, tag: string): boolean {
  if (tag === "all") return true;
  if (Array.isArray(ex.tags) && ex.tags.includes(tag)) return true;
  if (ex.folder === tag) return true;
  // Body-area fallback so filtering "Shoulder" still surfaces exercises tagged
  // by area rather than explicit tag.
  if (ex.bodyArea.toLowerCase() === tag.toLowerCase()) return true;
  return false;
}

/** Badge colour classes keyed by display status. */
export const STATUS_BADGE_CLASSES: Record<
  ExerciseDisplayStatus,
  { bg: string; text: string; border: string }
> = {
  approved: {
    bg: "bg-green-50",
    text: "text-green-700",
    border: "border-green-200",
  },
  draft: {
    bg: "bg-amber-50",
    text: "text-amber-700",
    border: "border-amber-200",
  },
  needs_review: {
    bg: "bg-neutral-100",
    text: "text-neutral-600",
    border: "border-neutral-200",
  },
};

export const STATUS_LABELS: Record<ExerciseDisplayStatus, string> = {
  approved: "Approved",
  draft: "Draft",
  needs_review: "Needs review",
};
