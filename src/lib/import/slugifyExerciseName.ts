/**
 * Converts an exercise name to a stable, URL-safe slug used as the
 * Firestore document ID. Distinct from `normalizeExerciseName` which
 * preserves spaces for deduplication query matching.
 *
 * Rules:
 * - lowercase
 * - trim whitespace
 * - replace spaces with hyphens
 * - remove punctuation (non-alphanumeric, non-hyphen)
 * - collapse repeated hyphens
 * - remove leading/trailing hyphens
 *
 * Example: "Single Leg Calf Raise!" → "single-leg-calf-raise"
 */
export function slugifyExerciseName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");
}
