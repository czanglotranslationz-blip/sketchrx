"use client";

import { getAppCheckToken } from "@/lib/firebase";

/** Headers for authenticated API routes (ID token + optional App Check). */
export async function buildProtectedApiHeaders(
  idToken: string,
): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  const appCheck = await getAppCheckToken();
  if (appCheck) {
    headers["X-Firebase-AppCheck"] = appCheck;
  }
  return headers;
}
