import { getAdminAuth, getAdminDb, isAdminConfigured } from "@/lib/firebase-admin";
import { getAllAdminEmails, getBootstrapAdminEmails } from "@/lib/admin/adminsConfig";

export type HealthCheck = {
  id: string;
  label: string;
  ok: boolean;
  detail: string;
};

export async function runAdminHealthChecks(): Promise<{
  checks: HealthCheck[];
  projectId: string | null;
}> {
  const checks: HealthCheck[] = [];
  const projectId =
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() ||
    null;

  checks.push({
    id: "admin_sdk",
    label: "Firebase Admin SDK",
    ok: isAdminConfigured(),
    detail: isAdminConfigured()
      ? "Service account or ADC configured."
      : "Missing FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY or GOOGLE_APPLICATION_CREDENTIALS.",
  });

  const db = getAdminDb();
  if (db) {
    try {
      await db.doc("config/tiers").get();
      checks.push({
        id: "firestore_tiers",
        label: "Firestore config/tiers",
        ok: true,
        detail: "Read succeeded.",
      });
    } catch (e) {
      checks.push({
        id: "firestore_tiers",
        label: "Firestore config/tiers",
        ok: false,
        detail: e instanceof Error ? e.message : "Read failed.",
      });
    }

    try {
      const snap = await db.collection("sharedExercises").limit(1).get();
      checks.push({
        id: "firestore_catalog",
        label: "Firestore sharedExercises",
        ok: true,
        detail: snap.empty ? "Collection readable (empty sample)." : "Sample doc read OK.",
      });
    } catch (e) {
      checks.push({
        id: "firestore_catalog",
        label: "Firestore sharedExercises",
        ok: false,
        detail: e instanceof Error ? e.message : "Read failed.",
      });
    }
  } else {
    checks.push({
      id: "firestore",
      label: "Firestore",
      ok: false,
      detail: "Admin DB unavailable.",
    });
  }

  const auth = getAdminAuth();
  if (auth) {
    checks.push({
      id: "admin_auth",
      label: "Firebase Admin Auth",
      ok: true,
      detail: "Auth client initialized.",
    });
  } else {
    checks.push({
      id: "admin_auth",
      label: "Firebase Admin Auth",
      ok: false,
      detail: "Auth client unavailable.",
    });
  }

  const bootstrap = getBootstrapAdminEmails();
  let totalAdmins = bootstrap.length;
  try {
    totalAdmins = (await getAllAdminEmails()).length;
  } catch {
    // keep bootstrap count
  }
  checks.push({
    id: "admin_emails",
    label: "Admin allowlist",
    ok: totalAdmins > 0,
    detail:
      totalAdmins > 0
        ? `${totalAdmins} admin(s) (${bootstrap.length} env bootstrap).`
        : "Empty — all admin API access is denied.",
  });

  checks.push({
    id: "storage_bucket",
    label: "Storage bucket env",
    ok: Boolean(
      process.env.FIREBASE_STORAGE_BUCKET?.trim() ||
        process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim(),
    ),
    detail:
      process.env.FIREBASE_STORAGE_BUCKET?.trim() ||
      process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim() ||
      "FIREBASE_STORAGE_BUCKET not set.",
  });

  return { checks, projectId };
}
