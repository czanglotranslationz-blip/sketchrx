import { getAdminDb } from "@/lib/firebase-admin";

export type ImportLogEntry = {
  id: string;
  clinicUid: string;
  type: string;
  dryRun: boolean;
  overwriteExisting: boolean;
  totalRows: number;
  imported: number;
  updated: number;
  skipped: number;
  failed: number;
  userId: string;
  createdAt: string | null;
};

function toIso(value: unknown): string | null {
  if (value && typeof (value as { toDate?: () => Date }).toDate === "function") {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  if (value instanceof Date) return value.toISOString();
  return null;
}

export async function adminListImportLogs(limit = 50): Promise<ImportLogEntry[]> {
  const db = getAdminDb();
  if (!db) throw new Error("Firestore Admin SDK not configured.");

  const snap = await db.collectionGroup("importLogs").limit(Math.min(limit * 3, 150)).get();

  const entries = snap.docs.map((d) => {
    const data = d.data() as Record<string, unknown>;
    const clinicUid = d.ref.parent.parent?.id ?? "";
    return {
      id: d.id,
      clinicUid,
      type: String(data.type ?? "exercise-bulk-import"),
      dryRun: Boolean(data.dryRun),
      overwriteExisting: Boolean(data.overwriteExisting),
      totalRows: Number(data.totalRows ?? 0),
      imported: Number(data.imported ?? 0),
      updated: Number(data.updated ?? 0),
      skipped: Number(data.skipped ?? 0),
      failed: Number(data.failed ?? 0),
      userId: String(data.userId ?? ""),
      createdAt: toIso(data.createdAt),
    };
  });

  return entries
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""))
    .slice(0, limit);
}
