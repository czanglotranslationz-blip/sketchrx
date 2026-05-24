import Papa from "papaparse";
import { slugifyExerciseName } from "./slugifyExerciseName";
import { mapImportRow } from "./mapImportRow";
import type { ParsedCsv, RawImportRow } from "./types";

const REQUIRED_COLUMNS = [
  "exerciseName",
  "category",
  "bodyRegion",
  "instructions",
  "imageFileName",
] as const;

/**
 * Normalises a CSV header string to camelCase so authors can write:
 *   exercise_name, Exercise Name, ExerciseName, exerciseName
 * and all map to "exerciseName".
 */
export function normalizeHeader(raw: string): string {
  const s = raw.trim();

  // Map common explicit aliases
  const ALIAS: Record<string, string> = {
    exercise_name: "exerciseName",
    exercisename: "exerciseName",
    "exercise name": "exerciseName",
    body_region: "bodyRegion",
    bodyregion: "bodyRegion",
    "body region": "bodyRegion",
    key_points: "keyPoints",
    keypoints: "keyPoints",
    "key points": "keyPoints",
    image_file_name: "imageFileName",
    imagefilename: "imageFileName",
    "image file name": "imageFileName",
    image_file: "imageFileName",
    imagefile: "imageFileName",
    "image file": "imageFileName",
  };

  const lower = s.toLowerCase().replace(/\s+/g, " ");
  if (ALIAS[lower]) return ALIAS[lower];

  // Generic: "Body Region" → "bodyRegion"
  const words = s.split(/[\s_]+/);
  if (words.length === 1) return s.charAt(0).toLowerCase() + s.slice(1);
  return (
    words[0].toLowerCase() +
    words
      .slice(1)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join("")
  );
}

export function parseExerciseCsv(text: string): ParsedCsv {
  const parseErrors: string[] = [];

  const result = Papa.parse<RawImportRow>(text, {
    header: true,
    skipEmptyLines: true,
    transformHeader: normalizeHeader,
    transform: (v) => v.trim(),
  });

  const detectedHeaders = result.meta.fields ?? [];
  const missingRequired = REQUIRED_COLUMNS.filter(
    (col) => !detectedHeaders.includes(col),
  );

  if (result.errors.length > 0) {
    for (const e of result.errors) {
      parseErrors.push(`Row ${e.row ?? "?"}: ${e.message}`);
    }
  }

  const rows = result.data
    .map((raw, i) => mapImportRow(raw, i + 1))
    .filter((r) => r.exerciseName !== "")
    .map((r) => ({ ...r, slug: slugifyExerciseName(r.exerciseName) }));

  return { rows, parseErrors, detectedHeaders, missingRequired };
}
