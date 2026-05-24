import type { BodyArea, Equipment, Exercise, SketchStyle } from "@/types/exercise";
import { findMatchingExercise as firestoreFindMatch } from "@/lib/firestore";

// ─── Alias map ────────────────────────────────────────────────────────────────

/** Input pattern → canonical form. Applied before punctuation stripping. */
const ALIASES: [RegExp, string][] = [
  // Clinical abbreviations
  [/\bclam\s+shell\b/gi, "clamshell"],
  [/\bER\b/g, "external rotation"],
  [/\bIR\b/g, "internal rotation"],
  [/\btheraband\b/gi, "resistance band"],
  [/\bthera\s*band\b/gi, "resistance band"],
  [/\bTKE\b/g, "terminal knee extension"],
  [/\bSLR\b/g, "straight leg raise"],
  [/\bROM\b/g, "range of motion"],
  [/\bHEP\b/g, "home exercise program"],

  // Single leg / stance
  [/\bSLS\b/gi, "single leg stand"],
  [/\bsingle\s+leg\s+stance\b/gi, "single leg stand"],
  [/\bsingle\s+leg\s+standing\b/gi, "single leg stand"],
  [/\bone\s+leg\s+stand(?:ing)?\b/gi, "single leg stand"],

  // Calf raise synonyms
  [/\bheel\s+raise\b/gi, "calf raise"],
  [/\bcalf\s+raise\s+off\s+step\b/gi, "step calf raise"],
  [/\bstanding\s+calf\s+raise\b/gi, "calf raise"],

  // Pallof press
  [/\bpall?\s*off\b/gi, "pallof press"],
  [/\bpallof\b/gi, "pallof press"],

  // Equipment synonyms
  [/\btheraband\b/gi, "resistance band"],
  [/\belastic\s+band\b/gi, "resistance band"],
  [/\bexercise\s+band\b/gi, "resistance band"],
  [/\bdb\b/gi, "dumbbell"],
  [/\bdumbbells\b/gi, "dumbbell"],
  [/\bkb\b/gi, "kettlebell"],
  [/\bBB\b/g, "barbell"],

  // Common exercise name variants
  [/\bglute\s+bridge\s+bilateral\b/gi, "glute bridge"],
  [/\bdead\s+bug\b/gi, "dead bug"],
  [/\bbird\s*-?\s*dog\b/gi, "bird dog"],
  [/\bside\s+lying\b/gi, "sidelying"],
  [/\bside-lying\b/gi, "sidelying"],
  [/\bprone\s+lying\b/gi, "prone"],
  [/\bsupine\s+lying\b/gi, "supine"],
  [/\bwall\s+sit\b/gi, "wall squat"],
  [/\bwall\s+slide\b/gi, "wall slides"],

  // General anatomy
  [/\bquad\b/gi, "quadriceps"],
  [/\bquads\b/gi, "quadriceps"],
  [/\bhams\b/gi, "hamstrings"],
  [/\bham\b/gi, "hamstring"],
  [/\bglutes\b/gi, "glute"],
];

// ─── normalizeExerciseName ────────────────────────────────────────────────────

/**
 * Normalises an exercise name for deduplication lookups.
 * - Lowercases and trims
 * - Applies alias expansions
 * - Removes punctuation (except hyphens between words)
 * - Collapses whitespace
 */
export function normalizeExerciseName(name: string): string {
  let n = name.toLowerCase().trim();
  for (const [pattern, replacement] of ALIASES) {
    n = n.replace(pattern, replacement);
  }
  n = n.replace(/[^\w\s-]/g, "").replace(/\s+/g, " ").trim();
  return n;
}

// ─── getCanonicalExerciseKey ──────────────────────────────────────────────────

/**
 * Returns a canonical key combining normalized name, body area, and equipment.
 * Used for broader deduplication that accounts for context.
 */
export function getCanonicalExerciseKey(input: {
  name: string;
  bodyArea: BodyArea;
  equipment: Equipment;
}): string {
  const norm = normalizeExerciseName(input.name);
  const area = input.bodyArea.toLowerCase().replace(/\W+/g, "");
  const equip = input.equipment.toLowerCase().replace(/\W+/g, "");
  return `${norm}|${area}|${equip}`;
}

// ─── Token overlap scoring ────────────────────────────────────────────────────

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^\w\s]/g, "")
      .split(/\s+/)
      .filter((t) => t.length > 1),
  );
}

function tokenOverlap(a: string, b: string): number {
  const ta = tokenize(a);
  const tb = tokenize(b);
  if (ta.size === 0 || tb.size === 0) return 0;
  let shared = 0;
  for (const t of ta) {
    if (tb.has(t)) shared++;
  }
  return shared / Math.max(ta.size, tb.size);
}

// ─── findSimilarExercises ─────────────────────────────────────────────────────

export type SimilarExerciseResult = {
  exercise: Exercise;
  score: number;
  reason: string;
};

/**
 * Returns a scored list of exercises similar to the candidate.
 * Does not include exact normalized-name matches (those are handled by findMatchingExercise).
 */
export function findSimilarExercises(
  existingExercises: Exercise[],
  candidate: { name: string; bodyArea: BodyArea; equipment: Equipment },
): SimilarExerciseResult[] {
  const candidateNorm = normalizeExerciseName(candidate.name);
  const candidateKey = getCanonicalExerciseKey(candidate);

  const results: SimilarExerciseResult[] = [];

  for (const exercise of existingExercises) {
    if (exercise.status === "archived") continue;

    const exerciseNorm = normalizeExerciseName(exercise.name);

    // Skip exact normalized match — handled by findMatchingExercise
    if (exerciseNorm === candidateNorm) continue;

    const exerciseKey = exercise.canonicalKey ?? getCanonicalExerciseKey({
      name: exercise.name,
      bodyArea: exercise.bodyArea,
      equipment: exercise.equipment,
    });

    let score = 0;
    let reason = "";

    if (exerciseKey === candidateKey) {
      score = 0.9;
      reason = "Same canonical key (name + body area + equipment)";
    } else {
      const overlap = tokenOverlap(exerciseNorm, candidateNorm);
      const sameArea = exercise.bodyArea === candidate.bodyArea;
      const sameEquip = exercise.equipment === candidate.equipment;

      if (overlap >= 0.6) {
        score = overlap * 0.7;
        reason = `Similar name (${Math.round(overlap * 100)}% token match)`;
      } else if (sameArea && sameEquip && overlap >= 0.3) {
        score = 0.5 + overlap * 0.2;
        reason = `Same body area & equipment with partial name match`;
      } else if (sameArea && overlap >= 0.4) {
        score = 0.4 + overlap * 0.2;
        reason = `Same body area (${candidate.bodyArea}) with similar name`;
      } else if (overlap >= 0.4) {
        score = overlap * 0.6;
        reason = `Similar name`;
      }
    }

    if (score >= 0.5) {
      results.push({ exercise, score, reason });
    }
  }

  return results
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
}

// ─── findMatchingExercise ─────────────────────────────────────────────────────

/**
 * Looks up an exact match (normalised name + equipment + style) from Firestore.
 */
export async function findMatchingExercise(
  userId: string,
  normalizedName: string,
  equipment: Equipment,
  style: SketchStyle,
): Promise<Exercise | null> {
  return firestoreFindMatch(userId, normalizedName, equipment, style);
}
