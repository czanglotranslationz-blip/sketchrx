/**
 * Server-only Admin Firestore helpers for the exercise bulk import.
 * Used by both the API route and the CLI script.
 *
 * All writes target `sharedExercises/{slug}` (current exercise collection).
 * Overwrite path uses `merge: false` (full replace except createdAt).
 */
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase-admin";

function db() {
  const adminDb = getAdminDb();
  if (!adminDb) throw new Error("Firestore Admin SDK not configured.");
  return adminDb;
}

/** Creates a new exercise document at sharedExercises/{slug}. */
export async function adminCreateExercise(
  slug: string,
  payload: Record<string, unknown>,
): Promise<void> {
  await db()
    .doc(`sharedExercises/${slug}`)
    .set({
      ...payload,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
}

/**
 * Updates an existing exercise document, preserving createdAt.
 * Uses set with merge so that fields not in payload are left alone, but
 * the core exercise data is fully replaced.
 */
export async function adminUpdateExercise(
  slug: string,
  payload: Record<string, unknown>,
): Promise<void> {
  await db()
    .doc(`sharedExercises/${slug}`)
    .set(
      { ...payload, updatedAt: FieldValue.serverTimestamp() },
      { merge: true },
    );
}

/** Returns true when sharedExercises/{slug} exists. */
export async function adminExerciseExists(slug: string): Promise<boolean> {
  const snap = await db().doc(`sharedExercises/${slug}`).get();
  return snap.exists;
}

/** Writes a bulk import audit log under clinics/{ownerUid}/importLogs/{id}. */
export async function adminWriteImportLog(
  ownerUid: string,
  log: {
    dryRun: boolean;
    overwriteExisting: boolean;
    totalRows: number;
    imported: number;
    updated: number;
    skipped: number;
    failed: number;
    userId: string;
  },
): Promise<string> {
  const ref = db()
    .collection(`clinics/${ownerUid}/importLogs`)
    .doc();
  await ref.set({
    type: "exercise-bulk-import",
    ...log,
    createdAt: FieldValue.serverTimestamp(),
  });
  return ref.id;
}
