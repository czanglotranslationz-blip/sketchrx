import type { Exercise } from "@/types/exercise";

/** Whether the signed-in user may edit this exercise in Firestore. */
export function canEditExercise(exercise: Exercise, userId: string): boolean {
  if (!userId) return false;
  if (exercise.id === "unsaved") return true;
  if (exercise.storage === "legacy") return true;
  return exercise.createdBy === userId;
}

export function exerciseUpdateOptions(exercise: Exercise) {
  return exercise.storage ? { storage: exercise.storage } : undefined;
}
