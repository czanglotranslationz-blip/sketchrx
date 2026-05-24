import { createHash } from "crypto";
import { getAdminDb } from "@/lib/firebase-admin";

export function getRequestIp(req: Request): string | null {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return null;
}

export function hashIp(ip: string): string {
  const salt = process.env.RATE_LIMIT_SALT?.trim() || "movesketch-rate-limit";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 32);
}

function currentHourKey(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}-${String(now.getUTCDate()).padStart(2, "0")}T${String(now.getUTCHours()).padStart(2, "0")}`;
}

function currentDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export type IpRateLimitResult =
  | { allowed: true; ipHash: string | null }
  | { allowed: false; ipHash: string | null; count: number; max: number };

export async function checkAndIncrementIpHourlyLimit(
  ip: string | null,
  maxPerHour: number,
): Promise<IpRateLimitResult> {
  if (!ip) return { allowed: true, ipHash: null };

  const db = getAdminDb();
  if (!db) return { allowed: true, ipHash: hashIp(ip) };

  const ipHash = hashIp(ip);
  const docId = `${currentHourKey()}_${ipHash}`;
  const ref = db.doc(`rateLimits/ip/${docId}`);

  try {
    const result = await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const count = snap.exists ? Number((snap.data() as Record<string, unknown>).count ?? 0) : 0;
      if (count >= maxPerHour) {
        return { allowed: false as const, count, max: maxPerHour };
      }
      tx.set(
        ref,
        {
          count: count + 1,
          hourKey: currentHourKey(),
          ipHash,
          updatedAt: new Date(),
        },
        { merge: true },
      );
      return { allowed: true as const };
    });

    if (!result.allowed) {
      return { allowed: false, ipHash, count: result.count, max: result.max };
    }
    return { allowed: true, ipHash };
  } catch (e) {
    console.error("[rateLimitIp] checkAndIncrementIpHourlyLimit:", e);
    return { allowed: true, ipHash };
  }
}

export type SignupRateLimitResult =
  | { allowed: true; ipHash: string | null }
  | { allowed: false; ipHash: string | null; count: number; max: number };

export async function checkSignupIpLimit(
  ip: string | null,
  maxPerDay: number,
): Promise<SignupRateLimitResult> {
  if (!ip) return { allowed: true, ipHash: null };

  const db = getAdminDb();
  if (!db) return { allowed: true, ipHash: hashIp(ip) };

  const ipHash = hashIp(ip);
  const docId = `${currentDateKey()}_${ipHash}`;
  const ref = db.doc(`rateLimits/signups/${docId}`);

  try {
    const snap = await ref.get();
    const count = snap.exists ? Number((snap.data() as Record<string, unknown>).count ?? 0) : 0;
    if (count >= maxPerDay) {
      return { allowed: false, ipHash, count, max: maxPerDay };
    }
    return { allowed: true, ipHash };
  } catch (e) {
    console.error("[rateLimitIp] checkSignupIpLimit:", e);
    return { allowed: true, ipHash };
  }
}

export async function incrementSignupIpCount(ip: string | null): Promise<void> {
  if (!ip) return;
  const db = getAdminDb();
  if (!db) return;

  const ipHash = hashIp(ip);
  const docId = `${currentDateKey()}_${ipHash}`;
  const ref = db.doc(`rateLimits/signups/${docId}`);

  try {
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const count = snap.exists ? Number((snap.data() as Record<string, unknown>).count ?? 0) : 0;
      tx.set(
        ref,
        {
          count: count + 1,
          dateKey: currentDateKey(),
          ipHash,
          updatedAt: new Date(),
        },
        { merge: true },
      );
    });
  } catch (e) {
    console.error("[rateLimitIp] incrementSignupIpCount:", e);
  }
}
