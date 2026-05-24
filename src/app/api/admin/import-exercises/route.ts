import { NextResponse } from "next/server";
import { extractIdToken, requireAdminCaller } from "@/lib/apiAuth";
import { importExercises } from "@/lib/import/importExercises";
import {
  adminCreateExercise,
  adminUpdateExercise,
  adminExerciseExists,
  adminWriteImportLog,
} from "@/lib/import/firestoreAdmin";
import type { ValidatedImportRow } from "@/lib/import/types";

/**
 * POST /api/admin/import-exercises
 */
export async function POST(req: Request) {
  let body: {
    idToken?: string;
    ownerUid?: string;
    dryRun?: boolean;
    overwriteExisting?: boolean;
    rows?: Array<ValidatedImportRow & { imageUrl?: string }>;
  };

  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const admin = await requireAdminCaller(extractIdToken(req, body.idToken));
  if (admin instanceof NextResponse) return admin;

  const ownerUid = body.ownerUid ?? admin.uid;
  const dryRun = body.dryRun ?? true;
  const overwriteExisting = body.overwriteExisting ?? false;
  const rows = body.rows;

  if (!Array.isArray(rows) || rows.length === 0) {
    return NextResponse.json({ error: "rows array is required and must not be empty." }, { status: 400 });
  }

  const importableRows = rows.filter((r) => !r.isBlocking);

  try {
    const result = await importExercises({
      rows: importableRows,
      ownerUid,
      dryRun,
      overwriteExisting,
      resolveImageUrl: async (row) => {
        const matched = rows.find((r) => r.slug === row.slug);
        return matched?.imageUrl ?? null;
      },
      createDoc: adminCreateExercise,
      updateDoc: adminUpdateExercise,
      docExists: adminExerciseExists,
    });

    let importLogId: string | null = null;
    if (!dryRun) {
      try {
        importLogId = await adminWriteImportLog(ownerUid, {
          dryRun,
          overwriteExisting,
          totalRows: rows.length,
          imported: result.imported,
          updated: result.updated,
          skipped: result.skipped,
          failed: result.failed,
          userId: admin.uid,
        });
      } catch {
        // Non-fatal
      }
    }

    return NextResponse.json({ ok: true, result, importLogId });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Import failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
