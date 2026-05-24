/**
 * Server-only tier config audit log.
 */
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase-admin";
import { DEFAULT_TIER_LIMITS, TIER_ORDER } from "@/lib/tiers";
import type { TierLimits, UserTier } from "@/types/user";

export type TierAuditEntry = {
  id: string;
  kind: "global_tiers" | "user_tier";
  previous: Record<UserTier, TierLimits> | null;
  next: Record<UserTier, TierLimits> | null;
  uid?: string;
  previousTier?: UserTier;
  nextTier?: UserTier;
  changedBy: { uid: string; email: string };
  changedAt: string;
  source: string;
};

async function db() {
  const adminDb = getAdminDb();
  if (!adminDb) throw new Error("Firestore Admin SDK not configured.");
  return adminDb;
}

export async function readCurrentTierConfig(): Promise<Record<UserTier, TierLimits>> {
  const snap = await (await db()).doc("config/tiers").get();
  if (!snap.exists) return { ...DEFAULT_TIER_LIMITS };
  const data = snap.data() as Record<string, unknown>;
  const result = {} as Record<UserTier, TierLimits>;
  for (const tier of TIER_ORDER) {
    const raw = data[tier] as Partial<TierLimits> | undefined;
    result[tier] = {
      generationLimit:
        typeof raw?.generationLimit === "number"
          ? raw.generationLimit
          : DEFAULT_TIER_LIMITS[tier].generationLimit,
      programLimit:
        typeof raw?.programLimit === "number"
          ? raw.programLimit
          : DEFAULT_TIER_LIMITS[tier].programLimit,
      shareLinksEnabled:
        typeof raw?.shareLinksEnabled === "boolean"
          ? raw.shareLinksEnabled
          : DEFAULT_TIER_LIMITS[tier].shareLinksEnabled,
      maxExercisesPerProgram:
        typeof raw?.maxExercisesPerProgram === "number"
          ? raw.maxExercisesPerProgram
          : DEFAULT_TIER_LIMITS[tier].maxExercisesPerProgram,
    };
  }
  return result;
}

export async function appendGlobalTierAudit(
  previous: Record<UserTier, TierLimits> | null,
  next: Record<UserTier, TierLimits>,
  changedBy: { uid: string; email: string },
  source = "admin_ui",
): Promise<void> {
  await (await db()).collection("config/tierAudit").add({
    kind: "global_tiers",
    previous,
    next,
    changedBy,
    changedAt: FieldValue.serverTimestamp(),
    source,
  });
}

export async function appendUserTierAudit(
  uid: string,
  previousTier: UserTier,
  nextTier: UserTier,
  changedBy: { uid: string; email: string },
  source = "admin_users",
): Promise<void> {
  await (await db()).collection("config/tierAudit").add({
    kind: "user_tier",
    uid,
    previousTier,
    nextTier,
    changedBy,
    changedAt: FieldValue.serverTimestamp(),
    source,
  });
}

export async function listTierAudit(limit = 50): Promise<TierAuditEntry[]> {
  const snap = await (await db())
    .collection("config/tierAudit")
    .orderBy("changedAt", "desc")
    .limit(limit)
    .get();

  return snap.docs.map((d) => {
    const data = d.data() as Record<string, unknown>;
    const changedAt = data.changedAt;
    let iso = "";
    if (changedAt && typeof (changedAt as { toDate?: () => Date }).toDate === "function") {
      iso = (changedAt as { toDate: () => Date }).toDate().toISOString();
    }
    const changedBy = data.changedBy as { uid: string; email: string };
    return {
      id: d.id,
      kind: (data.kind as TierAuditEntry["kind"]) ?? "global_tiers",
      previous: (data.previous as Record<UserTier, TierLimits> | null) ?? null,
      next: (data.next as Record<UserTier, TierLimits> | null) ?? null,
      uid: data.uid ? String(data.uid) : undefined,
      previousTier: data.previousTier as UserTier | undefined,
      nextTier: data.nextTier as UserTier | undefined,
      changedBy,
      changedAt: iso,
      source: String(data.source ?? ""),
    };
  });
}
