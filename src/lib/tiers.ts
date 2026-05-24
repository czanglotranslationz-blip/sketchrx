/**
 * Tier configuration — single source of truth for plan limits.
 *
 * These are the code-level defaults. They are used when the Firestore
 * /config/tiers document is missing or incomplete.
 *
 * At runtime the admin UI writes overrides to /config/tiers; the API and
 * UI always merge Firestore overrides on top of these defaults so limits
 * can be adjusted without a redeploy.
 *
 * -1 means unlimited.
 */

import type { UserTier, TierLimits } from "@/types/user";

export const TIER_LABELS: Record<UserTier, string> = {
  free:    "Free",
  starter: "Starter",
  pro:     "Pro",
  clinic:  "Clinic",
};

export const TIER_ORDER: UserTier[] = ["free", "starter", "pro", "clinic"];

export const NEXT_TIER: Record<UserTier, UserTier | null> = {
  free: "starter",
  starter: "pro",
  pro: "clinic",
  clinic: null,
};

/** Code-level defaults. Never changes without a deploy. */
export const DEFAULT_TIER_LIMITS: Record<UserTier, TierLimits> = {
  free: {
    generationLimit: 3,
    programLimit: 5,
    shareLinksEnabled: false,
    maxExercisesPerProgram: 8,
  },
  starter: {
    generationLimit: 50,
    programLimit: 20,
    shareLinksEnabled: true,
    maxExercisesPerProgram: 12,
  },
  pro: {
    generationLimit: 150,
    programLimit: -1,
    shareLinksEnabled: true,
    maxExercisesPerProgram: 20,
  },
  clinic: {
    generationLimit: 500,
    programLimit: -1,
    shareLinksEnabled: true,
    maxExercisesPerProgram: -1,
  },
};

/**
 * Merges Firestore overrides on top of code defaults for a single tier.
 * Any field present in `overrides` replaces the default; missing fields
 * fall back to the code default.
 */
export function resolveTierLimits(
  tier: UserTier,
  overrides?: Partial<TierLimits>,
): TierLimits {
  const defaults = DEFAULT_TIER_LIMITS[tier];
  if (!overrides) return defaults;
  return {
    generationLimit:
      typeof overrides.generationLimit === "number"
        ? overrides.generationLimit
        : defaults.generationLimit,
    programLimit:
      typeof overrides.programLimit === "number"
        ? overrides.programLimit
        : defaults.programLimit,
    shareLinksEnabled:
      typeof overrides.shareLinksEnabled === "boolean"
        ? overrides.shareLinksEnabled
        : defaults.shareLinksEnabled,
    maxExercisesPerProgram:
      typeof overrides.maxExercisesPerProgram === "number"
        ? overrides.maxExercisesPerProgram
        : defaults.maxExercisesPerProgram,
  };
}

/** Convenience: is this limit effectively unlimited? */
export function isUnlimited(limit: number): boolean {
  return limit < 0;
}

/** Returns a human-readable limit string, e.g. "50" or "Unlimited". */
export function formatLimit(limit: number): string {
  return isUnlimited(limit) ? "Unlimited" : String(limit);
}
