/**
 * Server-only admin support: usage adjustments and per-user tier overrides.
 */
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase-admin";
import { getEffectiveTierLimitsForUser } from "@/lib/effectiveLimits";
import type { TierLimits, TierOverrides } from "@/types/user";

function adminCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

function usageRef(uid: string) {
  const db = getAdminDb();
  if (!db) throw new Error("Firestore Admin SDK not configured.");
  return db.doc(`clinics/${uid}/usage/${adminCurrentMonthKey()}`);
}

function clinicRef(uid: string) {
  const db = getAdminDb();
  if (!db) throw new Error("Firestore Admin SDK not configured.");
  return db.doc(`clinics/${uid}`);
}

export type UsageAdjustAction =
  | { action: "reset_generations" }
  | { action: "set_generation_count"; count: number }
  | { action: "add_generation_bonus"; bonus: number; note?: string }
  | { action: "clear_bonus" };

export async function adminAdjustUserUsage(
  uid: string,
  payload: UsageAdjustAction,
  actorEmail: string,
): Promise<void> {
  const ref = usageRef(uid);
  const monthKey = adminCurrentMonthKey();
  const snap = await ref.get();

  if (payload.action === "reset_generations") {
    await ref.set(
      {
        monthKey,
        generationCount: 0,
        adjustedBy: actorEmail,
        adjustmentNote: "reset_generations",
        adjustedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
    return;
  }

  if (payload.action === "set_generation_count") {
    if (payload.count < 0) throw new Error("Count must be non-negative.");
    await ref.set(
      {
        monthKey,
        generationCount: payload.count,
        adjustedBy: actorEmail,
        adjustmentNote: "set_generation_count",
        adjustedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
    return;
  }

  if (payload.action === "add_generation_bonus") {
    if (payload.bonus <= 0) throw new Error("Bonus must be positive.");
    const current = snap.exists
      ? Number((snap.data() as Record<string, unknown>).generationBonus ?? 0)
      : 0;
    await ref.set(
      {
        monthKey,
        generationBonus: current + payload.bonus,
        adjustedBy: actorEmail,
        adjustmentNote: payload.note ?? `add_bonus_${payload.bonus}`,
        adjustedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
    return;
  }

  if (payload.action === "clear_bonus") {
    await ref.set(
      {
        generationBonus: 0,
        adjustedBy: actorEmail,
        adjustmentNote: "clear_bonus",
        adjustedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
  }
}

export async function adminSetUserTierOverrides(
  uid: string,
  overrides: Partial<TierLimits> & { reason?: string; expiresAt?: string },
  actorEmail: string,
): Promise<void> {
  const ref = clinicRef(uid);
  const snap = await ref.get();
  if (!snap.exists) {
    await ref.set({ tier: "free" }, { merge: true });
  }

  const tierOverrides: TierOverrides = {
    ...overrides,
    setBy: actorEmail,
    setAt: new Date().toISOString(),
  };

  await ref.set({ tierOverrides }, { merge: true });
}

export async function adminClearUserTierOverrides(uid: string): Promise<void> {
  const ref = clinicRef(uid);
  await ref.set({ tierOverrides: FieldValue.delete() }, { merge: true });
}

export async function adminGetUserEffectiveLimits(uid: string) {
  return getEffectiveTierLimitsForUser(uid);
}
