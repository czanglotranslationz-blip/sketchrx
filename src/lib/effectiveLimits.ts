/**
 * Server-only: resolve effective tier limits for a clinic user (tier + overrides + bonus).
 */
import {
  adminGetMonthlyGenerationCount,
  adminGetTierLimits,
  adminGetUserTier,
} from "@/lib/firebase-admin";
import { getAdminDb } from "@/lib/firebase-admin";
import { isUnlimited, resolveTierLimits } from "@/lib/tiers";
import type { TierLimits, TierOverrides, UserTier } from "@/types/user";

function adminCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

function parseTierOverrides(raw: unknown): TierOverrides | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const o = raw as Record<string, unknown>;
  const expiresAt = o.expiresAt ? String(o.expiresAt) : undefined;
  if (expiresAt && new Date(expiresAt).getTime() < Date.now()) {
    return undefined;
  }
  const result: TierOverrides = {};
  if (typeof o.generationLimit === "number") result.generationLimit = o.generationLimit;
  if (typeof o.programLimit === "number") result.programLimit = o.programLimit;
  if (typeof o.shareLinksEnabled === "boolean") result.shareLinksEnabled = o.shareLinksEnabled;
  if (typeof o.maxExercisesPerProgram === "number") {
    result.maxExercisesPerProgram = o.maxExercisesPerProgram;
  }
  if (expiresAt) result.expiresAt = expiresAt;
  if (o.reason) result.reason = String(o.reason);
  if (o.setBy) result.setBy = String(o.setBy);
  if (o.setAt) result.setAt = String(o.setAt);
  const hasLimit =
    result.generationLimit !== undefined ||
    result.programLimit !== undefined ||
    result.shareLinksEnabled !== undefined ||
    result.maxExercisesPerProgram !== undefined;
  return hasLimit ? result : undefined;
}

function mergeUserOverrides(base: TierLimits, overrides?: TierOverrides): TierLimits {
  if (!overrides) return base;
  return {
    generationLimit:
      overrides.generationLimit !== undefined
        ? overrides.generationLimit
        : base.generationLimit,
    programLimit:
      overrides.programLimit !== undefined ? overrides.programLimit : base.programLimit,
    shareLinksEnabled:
      overrides.shareLinksEnabled !== undefined
        ? overrides.shareLinksEnabled
        : base.shareLinksEnabled,
    maxExercisesPerProgram:
      overrides.maxExercisesPerProgram !== undefined
        ? overrides.maxExercisesPerProgram
        : base.maxExercisesPerProgram,
  };
}

export type MonthlyUsageSnapshot = {
  monthKey: string;
  generationCount: number;
  pdfExportCount: number;
  generationBonus: number;
};

export type EffectiveLimitsResult = {
  tier: UserTier;
  limits: TierLimits;
  tierOverrides?: TierOverrides;
  usage: MonthlyUsageSnapshot;
  effectiveGenerationLimit: number;
};

async function getMonthlyUsageSnapshot(uid: string): Promise<MonthlyUsageSnapshot> {
  const monthKey = adminCurrentMonthKey();
  const db = getAdminDb();
  if (!db) {
    return { monthKey, generationCount: 0, pdfExportCount: 0, generationBonus: 0 };
  }
  const snap = await db.doc(`clinics/${uid}/usage/${monthKey}`).get();
  if (!snap.exists) {
    return { monthKey, generationCount: 0, pdfExportCount: 0, generationBonus: 0 };
  }
  const d = snap.data() as Record<string, unknown>;
  return {
    monthKey,
    generationCount: Number(d.generationCount ?? 0),
    pdfExportCount: Number(d.pdfExportCount ?? 0),
    generationBonus: Number(d.generationBonus ?? 0),
  };
}

export async function getEffectiveTierLimitsForUser(
  uid: string,
): Promise<EffectiveLimitsResult> {
  const db = getAdminDb();
  const tier = await adminGetUserTier(uid);
  const baseLimits = await adminGetTierLimits(tier);

  let tierOverrides: TierOverrides | undefined;
  if (db) {
    const clinicSnap = await db.doc(`clinics/${uid}`).get();
    if (clinicSnap.exists) {
      tierOverrides = parseTierOverrides(
        (clinicSnap.data() as Record<string, unknown>).tierOverrides,
      );
    }
  }

  const limits = mergeUserOverrides(baseLimits, tierOverrides);
  const usage = await getMonthlyUsageSnapshot(uid);

  let effectiveGenerationLimit = limits.generationLimit;
  if (!isUnlimited(limits.generationLimit) && usage.generationBonus > 0) {
    effectiveGenerationLimit = limits.generationLimit + usage.generationBonus;
  }

  return {
    tier,
    limits,
    tierOverrides,
    usage,
    effectiveGenerationLimit,
  };
}

export async function getEffectiveGenerationAllowance(uid: string): Promise<{
  tier: UserTier;
  monthlyCount: number;
  effectiveGenerationLimit: number;
  allowed: boolean;
}> {
  const effective = await getEffectiveTierLimitsForUser(uid);
  const monthlyCount = effective.usage.generationCount;
  const limit = effective.effectiveGenerationLimit;
  const allowed = isUnlimited(limit) || monthlyCount < limit;
  return {
    tier: effective.tier,
    monthlyCount,
    effectiveGenerationLimit: limit,
    allowed,
  };
}
