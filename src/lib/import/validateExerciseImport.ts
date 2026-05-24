import type { ExerciseImportRow, ValidatedImportRow } from "./types";

const SUPPORTED_IMAGE_FORMATS = new Set([".png", ".jpg", ".jpeg", ".webp"]);

function getExtension(filename: string): string {
  const idx = filename.lastIndexOf(".");
  return idx >= 0 ? filename.slice(idx).toLowerCase() : "";
}

/**
 * Validates a list of parsed import rows.
 *
 * @param rows         Parsed rows from the CSV.
 * @param imageFileMap Map of lowercased filename → original File object.
 * @param existingSlugs Set of slugs already present in Firestore (for "already exists" warnings).
 */
export function validateExerciseImport(
  rows: ExerciseImportRow[],
  imageFileMap: Map<string, File>,
  existingSlugs: Set<string> = new Set(),
): ValidatedImportRow[] {
  // First pass: detect duplicate slugs within the CSV
  const slugCounts = new Map<string, number>();
  for (const row of rows) {
    slugCounts.set(row.slug, (slugCounts.get(row.slug) ?? 0) + 1);
  }

  return rows.map((row): ValidatedImportRow => {
    const errors: string[] = [];
    const warnings: string[] = [];

    // --- Required field checks ---
    if (!row.exerciseName) errors.push("Missing exercise name");
    if (!row.category) errors.push("Missing category");
    if (!row.bodyRegion) errors.push("Missing body region");
    if (row.bodyArea === null) {
      errors.push(`Unknown body region "${row.bodyRegion}"`);
    }
    if (row.instructions.length === 0) errors.push("Missing instructions");
    if (!row.imageFileName) errors.push("Missing image file name");

    // --- Image presence and format ---
    let imageStatus: ValidatedImportRow["status"] = "ready";

    if (row.imageFileName) {
      const ext = getExtension(row.imageFileName);
      if (!SUPPORTED_IMAGE_FORMATS.has(ext)) {
        errors.push(
          `Unsupported image format "${ext || "(none)"}". Use .png, .jpg, .jpeg, or .webp`,
        );
        imageStatus = "invalid_image_format";
      } else {
        const found = imageFileMap.has(row.imageFileName.toLowerCase());
        if (!found) {
          errors.push(`Image file not uploaded: ${row.imageFileName}`);
          imageStatus = "missing_image";
        }
      }
    }

    // --- Duplicate name within CSV ---
    if ((slugCounts.get(row.slug) ?? 0) > 1) {
      errors.push(`Duplicate exercise name in CSV: "${row.exerciseName}"`);
      imageStatus = "duplicate_name";
    }

    // --- Warnings (non-blocking) ---
    if (existingSlugs.has(row.slug)) {
      warnings.push("Exercise already exists in Firestore");
      // Will be shown as "Already exists" badge if status is still ready
    }
    if (row.instructions.join("").length > 1000) {
      warnings.push("Instructions are very long (>1000 chars)");
    }
    if (!row.sets && !row.reps && !row.time && !row.frequency) {
      warnings.push("No dosage fields (sets, reps, time, frequency)");
    }
    if (row.tags.length === 0) {
      warnings.push("No tags");
    }

    const isBlocking = errors.length > 0;

    let finalStatus: ValidatedImportRow["status"];
    if (errors.length > 0) {
      if (imageStatus !== "ready") {
        finalStatus = imageStatus;
      } else {
        finalStatus = "missing_required";
      }
    } else if (existingSlugs.has(row.slug)) {
      finalStatus = "already_exists";
    } else {
      finalStatus = "ready";
    }

    return {
      ...row,
      status: finalStatus,
      warnings,
      errors,
      isBlocking,
    };
  });
}

/** Returns true if any validated rows have blocking errors. */
export function hasBlockingErrors(rows: ValidatedImportRow[]): boolean {
  return rows.some((r) => r.isBlocking);
}
