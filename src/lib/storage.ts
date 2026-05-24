"use client";

import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { getFirebaseStorage } from "@/lib/firebase";

/**
 * Converts a base64 PNG string to a Blob, uploads it to
 * exercises/{exerciseId}.png in the shared library path, and returns
 * the download URL. The userId param is kept for signature compat but
 * is no longer used in the storage path.
 */
export async function uploadBase64ImageToFirebaseStorage(
  _userId: string,
  exerciseId: string,
  base64: string,
): Promise<string> {
  const storage = getFirebaseStorage();
  if (!storage) throw new Error("Firebase Storage is not configured.");

  const byteCharacters = atob(base64);
  const byteNumbers = new Uint8Array(byteCharacters.length);
  for (let i = 0; i < byteCharacters.length; i++) {
    byteNumbers[i] = byteCharacters.charCodeAt(i);
  }
  const blob = new Blob([byteNumbers], { type: "image/png" });

  const path = `exercises/${exerciseId}.png`;
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, blob, { contentType: "image/png" });
  return getDownloadURL(storageRef);
}

/**
 * Uploads a real image File for a bulk-imported exercise.
 * Path: exercises/{slug}.{ext}
 * Returns the download URL and the storage path.
 */
export async function uploadExerciseImageFile(
  slug: string,
  file: File,
): Promise<{ imageUrl: string; imagePath: string }> {
  const storage = getFirebaseStorage();
  if (!storage) throw new Error("Firebase Storage is not configured.");

  const ext = file.name.split(".").pop()?.toLowerCase() ?? "png";
  const path = `exercises/${slug}.${ext}`;
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, file, { contentType: file.type || `image/${ext}` });
  const imageUrl = await getDownloadURL(storageRef);
  return { imageUrl, imagePath: path };
}

/**
 * Uploads a logo blob under clinics/{userId}/logo.{ext} and returns the URL.
 */
export async function uploadLogoToFirebaseStorage(
  userId: string,
  file: File,
): Promise<string> {
  const storage = getFirebaseStorage();
  if (!storage) throw new Error("Firebase Storage is not configured.");

  const ext = file.name.split(".").pop() ?? "png";
  const path = `clinics/${userId}/logo.${ext}`;
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, file, { contentType: file.type });
  return getDownloadURL(storageRef);
}
