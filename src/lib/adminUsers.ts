import type { BillingInfo, TierOverrides, UserTier } from "@/types/user";
import { TIER_ORDER } from "@/lib/tiers";
import { getAdminAuth, getAdminDb } from "@/lib/firebase-admin";
import { getEffectiveTierLimitsForUser } from "@/lib/effectiveLimits";

export function parseUserTier(raw: unknown): UserTier {
  return TIER_ORDER.includes(raw as UserTier) ? (raw as UserTier) : "free";
}

export async function resolveTargetUid(input: {
  email?: string;
  uid?: string;
}): Promise<{ uid: string } | { error: string; status: number }> {
  const auth = getAdminAuth();
  if (!auth) {
    return { error: "Firebase Admin Auth is not configured.", status: 503 };
  }

  if (input.uid?.trim()) {
    try {
      await auth.getUser(input.uid.trim());
      return { uid: input.uid.trim() };
    } catch {
      return { error: "User not found for uid.", status: 404 };
    }
  }

  const email = input.email?.trim().toLowerCase();
  if (!email) {
    return { error: "email or uid is required.", status: 400 };
  }

  try {
    const record = await auth.getUserByEmail(email);
    return { uid: record.uid };
  } catch {
    return { error: `No user found for ${email}.`, status: 404 };
  }
}

function adminCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

export async function fetchAdminUserSnapshot(uid: string) {
  const auth = getAdminAuth();
  const db = getAdminDb();
  if (!auth || !db) {
    throw new Error("Firebase Admin is not configured.");
  }

  const record = await auth.getUser(uid);
  const clinicSnap = await db.doc(`clinics/${uid}`).get();
  const clinicData = (clinicSnap.data() ?? {}) as Record<string, unknown>;

  const monthKey = adminCurrentMonthKey();
  const monthSnap = await db.doc(`clinics/${uid}/usage/${monthKey}`).get();
  const monthData = (monthSnap.data() ?? {}) as Record<string, unknown>;

  const dateKey = new Date().toISOString().slice(0, 10);
  const dailySnap = await db.doc(`clinics/${uid}/usage/daily`).get();
  const dailyData = (dailySnap.data() ?? {}) as Record<string, unknown>;
  const blockedToday =
    String(dailyData.dateKey ?? "") === dateKey ? Number(dailyData.blockedCount ?? 0) : 0;

  const attemptsSnap = await db
    .collection(`clinics/${uid}/generationAttempts`)
    .orderBy("createdAt", "desc")
    .limit(20)
    .get();

  const attempts = attemptsSnap.docs.map((d) => {
    const data = d.data() as Record<string, unknown>;
    const createdAt = data.createdAt;
    let createdAtIso: string | null = null;
    if (createdAt && typeof (createdAt as { toDate?: () => Date }).toDate === "function") {
      createdAtIso = (createdAt as { toDate: () => Date }).toDate().toISOString();
    } else if (createdAt instanceof Date) {
      createdAtIso = createdAt.toISOString();
    }
    return {
      id: d.id,
      exerciseName: String(data.exerciseName ?? ""),
      allowed: Boolean(data.allowed),
      blockedReason: data.blockedReason ? String(data.blockedReason) : undefined,
      severity: String(data.severity ?? ""),
      ipHash: data.ipHash ? String(data.ipHash) : undefined,
      createdAt: createdAtIso,
    };
  });

  return {
    uid: record.uid,
    email: record.email ?? null,
    emailVerified: record.emailVerified,
    disabled: record.disabled,
    tier: parseUserTier(clinicData.tier),
    clinicName: clinicData.clinicName ? String(clinicData.clinicName) : "",
    tierOverrides: (clinicData.tierOverrides as TierOverrides | undefined) ?? undefined,
    billing: (clinicData.billing as BillingInfo | undefined) ?? undefined,
    effective: await getEffectiveTierLimitsForUser(uid),
    usage: {
      monthKey,
      generationCount: Number(monthData.generationCount ?? 0),
      pdfExportCount: Number(monthData.pdfExportCount ?? 0),
      blockedToday,
    },
    generationAttempts: attempts,
  };
}
