/**
 * Server-only Firebase Admin SDK initialisation.
 * Import only from API routes and server components — never from client code.
 *
 * Configuration (set in .env.local):
 *   FIREBASE_PROJECT_ID        — defaults to NEXT_PUBLIC_FIREBASE_PROJECT_ID
 *   FIREBASE_CLIENT_EMAIL      — service account email (Firebase Console → Project settings → Service accounts)
 *   FIREBASE_PRIVATE_KEY       — service account private key (use literal \n for newlines)
 *
 * Or set GOOGLE_APPLICATION_CREDENTIALS to a service-account JSON file path.
 *
 * Without service-account credentials, Admin features are disabled (no Firestore
 * logging/rate limits server-side) but OpenAI image generation still works.
 */

import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getAuth, type DecodedIdToken } from "firebase-admin/auth";
import { DEFAULT_TIER_LIMITS, resolveTierLimits, TIER_ORDER } from "@/lib/tiers";
import type { TierLimits, UserTier } from "@/types/user";

function resolveProjectId(): string | undefined {
  return (
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() ||
    undefined
  );
}

/** True when Admin SDK can talk to Firebase (service account or ADC). */
export function isAdminConfigured(): boolean {
  const projectId = resolveProjectId();
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.trim();
  if (projectId && clientEmail && privateKey) return true;
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim()) return true;
  return false;
}

function initAdmin(): App | null {
  if (getApps().length > 0) return getApps()[0] ?? null;

  if (!isAdminConfigured()) {
    if (process.env.NODE_ENV === "development") {
      console.warn(
        "[firebase-admin] Service account not configured — server-side usage logging and tier limits disabled. " +
          "Add FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY to .env.local.",
      );
    }
    return null;
  }

  const projectId = resolveProjectId();
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");

  if (projectId && clientEmail && privateKey) {
    return initializeApp({
      credential: cert({ projectId, clientEmail, privateKey }),
    });
  }

  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    return initializeApp();
  }

  return null;
}

let _adminDb: ReturnType<typeof getFirestore> | null = null;
let _adminAuth: ReturnType<typeof getAuth> | null = null;

export function getAdminDb(): ReturnType<typeof getFirestore> | null {
  if (!isAdminConfigured()) return null;
  try {
    const app = initAdmin();
    if (!app) return null;
    if (!_adminDb) _adminDb = getFirestore(app);
    return _adminDb;
  } catch (e) {
    console.error("[firebase-admin] getAdminDb failed:", e);
    return null;
  }
}

export function getAdminAuth(): ReturnType<typeof getAuth> | null {
  if (!isAdminConfigured()) return null;
  try {
    const app = initAdmin();
    if (!app) return null;
    if (!_adminAuth) _adminAuth = getAuth(app);
    return _adminAuth;
  } catch (e) {
    console.error("[firebase-admin] getAdminAuth failed:", e);
    return null;
  }
}

/** Verifies a Firebase ID token; returns decoded claims or null if invalid. */
export async function verifyIdTokenFull(token: string): Promise<DecodedIdToken | null> {
  const auth = getAdminAuth();
  if (!auth) return null;
  try {
    return await auth.verifyIdToken(token);
  } catch {
    return null;
  }
}

/** Verifies a Firebase ID token and returns the userId, or null if invalid. */
export async function verifyIdToken(token: string): Promise<string | null> {
  const decoded = await verifyIdTokenFull(token);
  return decoded?.uid ?? null;
}

// ─── Daily usage (kept for backward compat) ───────────────────────────────────

export async function adminIncrementGenerationCount(userId: string): Promise<void> {
  const db = getAdminDb();
  if (!db) return;
  try {
    const dateKey = new Date().toISOString().slice(0, 10);
    const ref = db.doc(`clinics/${userId}/usage/daily`);
    const snap = await ref.get();
    if (!snap.exists || (snap.data() as Record<string, unknown>)?.dateKey !== dateKey) {
      await ref.set({ dateKey, generationCount: 1, blockedCount: 0, updatedAt: new Date() });
    } else {
      await ref.update({
        generationCount: (snap.data() as Record<string, unknown>).generationCount as number + 1,
        updatedAt: new Date(),
      });
    }
  } catch (e) {
    console.error("[firebase-admin] adminIncrementGenerationCount:", e);
  }
}

export async function adminGetDailyGenerationCount(userId: string): Promise<number> {
  const db = getAdminDb();
  if (!db) return 0;
  try {
    const dateKey = new Date().toISOString().slice(0, 10);
    const ref = db.doc(`clinics/${userId}/usage/daily`);
    const snap = await ref.get();
    if (!snap.exists) return 0;
    const d = snap.data() as Record<string, unknown>;
    if (d.dateKey !== dateKey) return 0;
    return Number(d.generationCount ?? 0);
  } catch {
    return 0;
  }
}

// ─── Monthly usage ────────────────────────────────────────────────────────────

function adminCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

export async function adminGetMonthlyGenerationCount(userId: string): Promise<number> {
  const db = getAdminDb();
  if (!db) return 0;
  try {
    const monthKey = adminCurrentMonthKey();
    const ref = db.doc(`clinics/${userId}/usage/${monthKey}`);
    const snap = await ref.get();
    if (!snap.exists) return 0;
    return Number((snap.data() as Record<string, unknown>).generationCount ?? 0);
  } catch {
    return 0;
  }
}

export async function adminIncrementMonthlyGenerationCount(userId: string): Promise<void> {
  const db = getAdminDb();
  if (!db) return;
  try {
    const monthKey = adminCurrentMonthKey();
    const ref = db.doc(`clinics/${userId}/usage/${monthKey}`);
    const snap = await ref.get();
    if (!snap.exists) {
      await ref.set({ monthKey, generationCount: 1, updatedAt: new Date() });
    } else {
      const current = Number((snap.data() as Record<string, unknown>).generationCount ?? 0);
      await ref.update({ generationCount: current + 1, updatedAt: new Date() });
    }
  } catch (e) {
    console.error("[firebase-admin] adminIncrementMonthlyGenerationCount:", e);
  }
}

export async function adminIncrementMonthlyPdfExportCount(userId: string): Promise<void> {
  const db = getAdminDb();
  if (!db) return;
  try {
    const monthKey = adminCurrentMonthKey();
    const ref = db.doc(`clinics/${userId}/usage/${monthKey}`);
    const snap = await ref.get();
    if (!snap.exists) {
      await ref.set({ monthKey, pdfExportCount: 1, updatedAt: new Date() });
    } else {
      const current = Number((snap.data() as Record<string, unknown>).pdfExportCount ?? 0);
      await ref.update({ pdfExportCount: current + 1, updatedAt: new Date() });
    }
  } catch (e) {
    console.error("[firebase-admin] adminIncrementMonthlyPdfExportCount:", e);
  }
}

// ─── Tier helpers ─────────────────────────────────────────────────────────────

export async function adminGetUserTier(userId: string): Promise<UserTier> {
  const db = getAdminDb();
  if (!db) return "free";
  try {
    const snap = await db.doc(`clinics/${userId}`).get();
    if (!snap.exists) return "free";
    const raw = (snap.data() as Record<string, unknown>).tier as string | undefined;
    return TIER_ORDER.includes(raw as UserTier) ? (raw as UserTier) : "free";
  } catch {
    return "free";
  }
}

export async function adminGetTierLimits(tier: UserTier): Promise<TierLimits> {
  const db = getAdminDb();
  if (!db) return DEFAULT_TIER_LIMITS[tier];
  try {
    const snap = await db.doc("config/tiers").get();
    if (!snap.exists) return DEFAULT_TIER_LIMITS[tier];
    const data = snap.data() as Record<string, unknown>;
    return resolveTierLimits(tier, data[tier] as Partial<TierLimits> | undefined);
  } catch {
    return DEFAULT_TIER_LIMITS[tier];
  }
}

export async function adminLogGenerationAttempt(
  userId: string,
  attempt: {
    exerciseName: string;
    normalizedName: string;
    allowed: boolean;
    blockedReason?: string;
    severity: string;
    ipHash?: string;
  },
): Promise<void> {
  const db = getAdminDb();
  if (!db) return;
  try {
    await db.collection(`clinics/${userId}/generationAttempts`).add({
      ...attempt,
      createdAt: new Date(),
    });
  } catch (e) {
    console.error("[firebase-admin] adminLogGenerationAttempt:", e);
  }
}

export async function adminIncrementBlockedCount(userId: string): Promise<void> {
  const db = getAdminDb();
  if (!db) return;
  try {
    const dateKey = new Date().toISOString().slice(0, 10);
    const ref = db.doc(`clinics/${userId}/usage/daily`);
    const snap = await ref.get();
    if (!snap.exists || (snap.data() as Record<string, unknown>)?.dateKey !== dateKey) {
      await ref.set({ dateKey, generationCount: 0, blockedCount: 1, updatedAt: new Date() });
    } else {
      await ref.update({
        blockedCount: (snap.data() as Record<string, unknown>).blockedCount as number + 1,
        updatedAt: new Date(),
      });
    }
  } catch (e) {
    console.error("[firebase-admin] adminIncrementBlockedCount:", e);
  }
}
