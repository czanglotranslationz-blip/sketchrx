/**
 * Server-only admin allowlist: env bootstrap + Firestore config/admins.
 */
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase-admin";
import { getAdminEmailList, getPublicAdminEmailList, type AdminEntry } from "@/lib/adminAccess";

const CONFIG_PATH = "config/admins";

export type { AdminEntry };

export function normalizeAdminEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Bootstrap operators from deployment env (not removable via UI). */
export function getBootstrapAdminEmails(): string[] {
  return getAdminEmailList();
}

export function getPublicBootstrapAdminEmails(): string[] {
  return getPublicAdminEmailList();
}

export async function getFirestoreAdminEmails(): Promise<string[]> {
  const db = getAdminDb();
  if (!db) return [];
  const snap = await db.doc(CONFIG_PATH).get();
  if (!snap.exists) return [];
  const data = snap.data();
  const raw = Array.isArray(data?.emails) ? data.emails : [];
  return [...new Set(raw.map((e) => normalizeAdminEmail(String(e))).filter(Boolean))];
}

export async function getAllAdminEmails(): Promise<string[]> {
  const bootstrap = getBootstrapAdminEmails();
  const firestore = await getFirestoreAdminEmails();
  return [...new Set([...bootstrap, ...firestore])];
}

export async function isAdminEmailAsync(email: string): Promise<boolean> {
  const normalized = normalizeAdminEmail(email);
  if (!normalized) return false;
  const all = await getAllAdminEmails();
  if (all.length === 0) return false;
  return all.includes(normalized);
}

export async function listAdminEntries(): Promise<AdminEntry[]> {
  const bootstrap = new Set(getBootstrapAdminEmails());
  const firestore = await getFirestoreAdminEmails();
  const entries: AdminEntry[] = [];
  for (const email of bootstrap) {
    entries.push({ email, source: "env" });
  }
  for (const email of firestore) {
    if (!bootstrap.has(email)) {
      entries.push({ email, source: "firestore" });
    }
  }
  return entries.sort((a, b) => a.email.localeCompare(b.email));
}

function assertValidEmail(email: string): string {
  const normalized = normalizeAdminEmail(email);
  if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    throw new Error("Enter a valid email address.");
  }
  return normalized;
}

export async function addFirestoreAdmin(
  email: string,
  actorUid: string,
  actorEmail: string,
): Promise<AdminEntry[]> {
  const normalized = assertValidEmail(email);
  const bootstrap = getBootstrapAdminEmails();
  if (bootstrap.includes(normalized)) {
    throw new Error("That address is already a bootstrap admin (from ADMIN_EMAILS).");
  }

  const existing = await getFirestoreAdminEmails();
  if (existing.includes(normalized)) {
    throw new Error("That address is already an admin.");
  }

  const db = getAdminDb();
  if (!db) throw new Error("Firestore Admin SDK not configured.");

  const emails = [...existing, normalized].sort();
  await db.doc(CONFIG_PATH).set(
    {
      emails,
      updatedAt: FieldValue.serverTimestamp(),
      updatedBy: actorUid,
      updatedByEmail: normalizeAdminEmail(actorEmail),
    },
    { merge: true },
  );

  return listAdminEntries();
}

export async function removeFirestoreAdmin(
  email: string,
  actorEmail: string,
): Promise<AdminEntry[]> {
  const normalized = assertValidEmail(email);
  const bootstrap = getBootstrapAdminEmails();
  if (bootstrap.includes(normalized)) {
    throw new Error(
      "Bootstrap admins from ADMIN_EMAILS cannot be removed here. Update deployment env instead.",
    );
  }

  const all = await getAllAdminEmails();
  if (!all.includes(normalized)) {
    throw new Error("That address is not an admin.");
  }

  const afterRemove = all.filter((e) => e !== normalized);
  if (afterRemove.length === 0) {
    throw new Error("Cannot remove the last admin.");
  }

  const firestore = await getFirestoreAdminEmails();
  if (!firestore.includes(normalized)) {
    throw new Error("That admin is not in the managed list.");
  }

  const db = getAdminDb();
  if (!db) throw new Error("Firestore Admin SDK not configured.");

  await db.doc(CONFIG_PATH).set(
    {
      emails: firestore.filter((e) => e !== normalized).sort(),
      updatedAt: FieldValue.serverTimestamp(),
      updatedByEmail: normalizeAdminEmail(actorEmail),
    },
    { merge: true },
  );

  return listAdminEntries();
}
