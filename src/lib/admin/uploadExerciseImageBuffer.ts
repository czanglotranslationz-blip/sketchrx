/**
 * Server-only: upload exercise image bytes to Firebase Storage (Admin SDK).
 */
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getStorage } from "firebase-admin/storage";

function resolveProjectId(): string {
  const id =
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim();
  if (!id) throw new Error("FIREBASE_PROJECT_ID is not set");
  return id;
}

function resolveStorageBucket(): string {
  const bucket =
    process.env.FIREBASE_STORAGE_BUCKET?.trim() ||
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim();
  if (!bucket) throw new Error("FIREBASE_STORAGE_BUCKET is not set");
  return bucket;
}

function ensureAdminInit() {
  if (getApps().length > 0) return;

  const projectId = resolveProjectId();
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const rawKey = process.env.FIREBASE_PRIVATE_KEY?.trim();
  const privateKey = rawKey?.replace(/\\n/g, "\n");

  if (projectId && clientEmail && privateKey) {
    initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
    return;
  }

  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    initializeApp();
    return;
  }

  throw new Error("Firebase Admin SDK not configured for Storage uploads.");
}

export async function uploadExerciseImageBuffer(
  slug: string,
  buffer: Buffer,
  ext: string,
): Promise<{ imageUrl: string; storagePath: string }> {
  ensureAdminInit();

  const safeExt = ext.toLowerCase().replace(/^\./, "") || "png";
  const bucket = getStorage().bucket(resolveStorageBucket());
  const storagePath = `exercises/${slug}.${safeExt}`;
  const mimeTypes: Record<string, string> = {
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    webp: "image/webp",
  };
  const contentType = mimeTypes[safeExt] ?? "image/png";

  const file = bucket.file(storagePath);
  await file.save(buffer, { metadata: { contentType } });

  const [url] = await file.getSignedUrl({
    action: "read",
    expires: "2099-01-01",
  });

  return { imageUrl: url, storagePath };
}
