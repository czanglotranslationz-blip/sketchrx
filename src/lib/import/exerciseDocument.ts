import { normalizeExerciseName, getCanonicalExerciseKey } from "@/lib/exerciseMatching";
import type { ExerciseImportRow } from "./types";

/**
 * Builds the Firestore document payload for a bulk-imported exercise.
 * Does not include `id`, `createdAt`, or `updatedAt` — those are
 * set by the Admin SDK write functions.
 */
export function buildImportExerciseDoc(
  row: ExerciseImportRow,
  imageUrl: string,
  ownerUid: string,
) {
  const normalizedName = normalizeExerciseName(row.exerciseName);
  const canonicalKey = getCanonicalExerciseKey({
    name: row.exerciseName,
    bodyArea: row.bodyArea ?? "General",
    equipment: row.equipment,
  });

  return {
    name: row.exerciseName,
    normalizedName,
    canonicalKey,
    bodyArea: row.bodyArea ?? "General",
    equipment: row.equipment,
    style: "Clean clinical" as const,
    imageUrl,
    prompt: "import:developer-bulk",
    instructions: row.instructions,
    ...(row.keyPoints.length > 0 ? { keyPoints: row.keyPoints } : {}),
    sets: row.sets,
    reps: row.reps,
    ...(row.time ? { time: row.time } : {}),
    frequency: row.frequency,
    notes: row.contraindications,
    ...(row.tags.length > 0 ? { tags: row.tags } : {}),
    ...(row.category ? { folder: row.category } : {}),
    status: "approved" as const,
    approved: true,
    createdBy: ownerUid,
  };
}
