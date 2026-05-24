import type { ValidatedImportRow, ImportResult } from "./types";
import { buildImportExerciseDoc } from "./exerciseDocument";

export type ImportExercisesOptions = {
  /** Validated rows (include only non-blocking rows for actual import). */
  rows: ValidatedImportRow[];
  /** Firebase Auth UID written to `createdBy`. */
  ownerUid: string;
  /** When true, validates everything but writes nothing to Firestore/Storage. */
  dryRun: boolean;
  /** When true, update docs that already exist; otherwise skip them. */
  overwriteExisting: boolean;
  /**
   * Resolves an image download URL by slug.
   * For the browser UI this does the Storage upload; for the script it
   * returns the already-uploaded URL or triggers an admin upload.
   */
  resolveImageUrl: (row: ValidatedImportRow) => Promise<string | null>;
  /**
   * Writes a new exercise document (create path).
   * Receives the slug as the doc ID and the payload without createdAt/updatedAt.
   */
  createDoc: (slug: string, payload: Record<string, unknown>) => Promise<void>;
  /**
   * Updates an existing exercise document (overwrite path).
   * Must NOT touch createdAt.
   */
  updateDoc: (slug: string, payload: Record<string, unknown>) => Promise<void>;
  /**
   * Returns true when a document with the given slug already exists in Firestore.
   * Used during the import phase for non-blocking double-check.
   */
  docExists: (slug: string) => Promise<boolean>;
};

export async function importExercises(
  opts: ImportExercisesOptions,
): Promise<ImportResult> {
  const { rows, ownerUid, dryRun, overwriteExisting } = opts;

  const result: ImportResult = {
    imported: 0,
    updated: 0,
    skipped: 0,
    failed: 0,
    missingImages: 0,
    rows: [],
  };

  for (const row of rows) {
    const entry: ImportResult["rows"][number] = {
      rowNumber: row.rowNumber,
      exerciseName: row.exerciseName,
      slug: row.slug,
      status: row.status,
      warnings: [...row.warnings],
      errors: [...row.errors],
    };

    // Skip blocking rows — they should never reach here from the API, but
    // guard defensively.
    if (row.isBlocking) {
      entry.status = "failed";
      result.failed++;
      result.rows.push(entry);
      continue;
    }

    if (dryRun) {
      // Dry run: count what would happen without writing anything.
      if (row.status === "already_exists") {
        if (overwriteExisting) {
          entry.status = "updated";
          result.updated++;
        } else {
          entry.status = "skipped";
          result.skipped++;
        }
      } else {
        entry.status = "imported";
        result.imported++;
      }
      result.rows.push(entry);
      continue;
    }

    // --- Real import ---
    try {
      const exists = await opts.docExists(row.slug);

      if (exists && !overwriteExisting) {
        entry.status = "skipped";
        result.skipped++;
        result.rows.push(entry);
        continue;
      }

      const imageUrl = await opts.resolveImageUrl(row);
      if (!imageUrl) {
        entry.status = "failed";
        entry.errors.push("Image upload failed or URL missing");
        result.failed++;
        result.missingImages++;
        result.rows.push(entry);
        continue;
      }

      const payload = buildImportExerciseDoc(row, imageUrl, ownerUid);

      if (exists && overwriteExisting) {
        await opts.updateDoc(row.slug, payload);
        entry.status = "updated";
        result.updated++;
      } else {
        await opts.createDoc(row.slug, payload);
        entry.status = "imported";
        result.imported++;
      }
    } catch (e) {
      entry.status = "failed";
      entry.errors.push(e instanceof Error ? e.message : "Unexpected error");
      result.failed++;
    }

    result.rows.push(entry);
  }

  return result;
}
