import { getAuth } from "firebase/auth";
import { buildProtectedApiHeaders } from "@/lib/protectedApi";

/**
 * Records one PDF export against the signed-in user's monthly usage (server-side).
 */
export async function recordPdfExport(): Promise<void> {
  const idToken = await getAuth().currentUser?.getIdToken();
  if (!idToken) return;

  const headers = await buildProtectedApiHeaders(idToken);
  const res = await fetch("/api/record-pdf-export", {
    method: "POST",
    headers,
    body: JSON.stringify({ idToken }),
  });

  if (!res.ok) {
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(json.error ?? `PDF usage update failed (HTTP ${res.status})`);
  }
}
