/**
 * Server-only: uploads an image file to Firebase Storage via the Admin SDK.
 * Used by the CLI import script (not the browser UI).
 *
 * Requires GOOGLE_APPLICATION_CREDENTIALS or service-account env vars.
 */
import * as fs from "fs";
import * as path from "path";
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

  throw new Error(
    "Firebase Admin SDK not configured. Set FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY (or GOOGLE_APPLICATION_CREDENTIALS).",
  );
}

export async function uploadExerciseImageAdmin(
  slug: string,
  imagePath: string,
): Promise<{ imageUrl: string; storagePath: string }> {
  ensureAdminInit();

  const bucket = getStorage().bucket(resolveStorageBucket());
  const ext = path.extname(imagePath).toLowerCase().replace(".", "") || "png";
  const storagePath = `exercises/${slug}.${ext}`;
  const mimeTypes: Record<string, string> = {
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    webp: "image/webp",
  };
  const contentType = mimeTypes[ext] ?? "image/png";

  await bucket.upload(imagePath, {
    destination: storagePath,
    metadata: { contentType },
  });

  const [url] = await bucket.file(storagePath).getSignedUrl({
    action: "read",
    expires: "2099-01-01",
  });

  return { imageUrl: url, storagePath };
}
