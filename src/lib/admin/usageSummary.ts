/**
 * Server-only platform usage summary for admin dashboard.
 */
import { getAdminAuth, getAdminDb } from "@/lib/firebase-admin";
import { getEffectiveTierLimitsForUser } from "@/lib/effectiveLimits";
import { isUnlimited } from "@/lib/tiers";
import { parseUserTier } from "@/lib/adminUsers";
import type { UserTier } from "@/types/user";

function currentMonthKey(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export type UsageSummaryRow = {
  uid: string;
  email: string | null;
  tier: UserTier;
  generationsUsed: number;
  effectiveGenerationLimit: number;
  percentUsed: number | null;
  blockedToday: number;
};

export type UsageSummaryResult = {
  monthKey: string;
  byTier: Record<UserTier, number>;
  nearLimit: number;
  atLimit: number;
  blockedTodayTotal: number;
  rows: UsageSummaryRow[];
  nextCursor: string | null;
};

export async function fetchUsageSummary(options: {
  limit?: number;
  cursor?: string;
}): Promise<UsageSummaryResult> {
  const db = getAdminDb();
  const auth = getAdminAuth();
  if (!db || !auth) throw new Error("Firebase Admin is not configured.");

  const pageSize = Math.min(Math.max(options.limit ?? 100, 1), 200);
  const monthKey = currentMonthKey();
  const dateKey = todayKey();

  let query = db.collection("clinics").orderBy("__name__").limit(pageSize);
  if (options.cursor) {
    const cursorSnap = await db.doc(`clinics/${options.cursor}`).get();
    if (cursorSnap.exists) {
      query = query.startAfter(cursorSnap);
    }
  }

  const snap = await query.get();
  const byTier: Record<UserTier, number> = {
    free: 0,
    starter: 0,
    pro: 0,
    clinic: 0,
  };
  let nearLimit = 0;
  let atLimit = 0;
  let blockedTodayTotal = 0;
  const rows: UsageSummaryRow[] = [];

  for (const doc of snap.docs) {
    const uid = doc.id;
    const data = doc.data() as Record<string, unknown>;
    const tier = parseUserTier(data.tier);
    byTier[tier] += 1;

    const effective = await getEffectiveTierLimitsForUser(uid);
    const used = effective.usage.generationCount;
    const limit = effective.effectiveGenerationLimit;

    const dailySnap = await db.doc(`clinics/${uid}/usage/daily`).get();
    const dailyData = (dailySnap.data() ?? {}) as Record<string, unknown>;
    const blockedToday =
      String(dailyData.dateKey ?? "") === dateKey ? Number(dailyData.blockedCount ?? 0) : 0;
    blockedTodayTotal += blockedToday;

    let percentUsed: number | null = null;
    if (!isUnlimited(limit) && limit > 0) {
      percentUsed = Math.round((used / limit) * 100);
      if (percentUsed >= 100) atLimit += 1;
      else if (percentUsed >= 80) nearLimit += 1;
    }

    let email: string | null = null;
    try {
      const userRecord = await auth.getUser(uid);
      email = userRecord.email ?? null;
    } catch {
      // auth user may not exist
    }

    rows.push({
      uid,
      email,
      tier,
      generationsUsed: used,
      effectiveGenerationLimit: limit,
      percentUsed,
      blockedToday,
    });
  }

  rows.sort((a, b) => (b.percentUsed ?? -1) - (a.percentUsed ?? -1));

  const nextCursor =
    snap.docs.length === pageSize ? snap.docs[snap.docs.length - 1]?.id ?? null : null;

  return {
    monthKey,
    byTier,
    nearLimit,
    atLimit,
    blockedTodayTotal,
    rows,
    nextCursor,
  };
}
