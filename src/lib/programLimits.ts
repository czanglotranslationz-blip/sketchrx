import { isUnlimited } from "@/lib/tiers";

/** Absolute ceiling enforced in Firestore rules (rules cannot read tier config). */
export const ABSOLUTE_MAX_EXERCISES_PER_PROGRAM = 24;

/** @deprecated Use effective limits from /api/me/limits */
export const MAX_EXERCISES_PER_PROGRAM = 12;

export function programExerciseLimitMessage(limit: number): string {
  if (isUnlimited(limit)) {
    return `Each program can include at most ${ABSOLUTE_MAX_EXERCISES_PER_PROGRAM} exercises.`;
  }
  return `Each program can include at most ${limit} exercises.`;
}

export function assertCanAddExerciseToProgram(itemCount: number, maxAllowed: number): void {
  const cap = isUnlimited(maxAllowed)
    ? ABSOLUTE_MAX_EXERCISES_PER_PROGRAM
    : Math.min(maxAllowed, ABSOLUTE_MAX_EXERCISES_PER_PROGRAM);
  if (itemCount >= cap) {
    throw new Error(programExerciseLimitMessage(maxAllowed));
  }
}

export function effectiveExerciseCap(maxExercisesPerProgram: number): number {
  if (isUnlimited(maxExercisesPerProgram)) {
    return ABSOLUTE_MAX_EXERCISES_PER_PROGRAM;
  }
  return Math.min(maxExercisesPerProgram, ABSOLUTE_MAX_EXERCISES_PER_PROGRAM);
}
