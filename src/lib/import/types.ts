import type { BodyArea, Equipment } from "@/types/exercise";

/** Raw parsed row from the CSV before field mapping. */
export type RawImportRow = Record<string, string>;

/** A fully-mapped import row ready for validation and Firestore write. */
export type ExerciseImportRow = {
  rowNumber: number;
  exerciseName: string;
  category: string;
  bodyRegion: string;
  bodyArea: BodyArea | null;
  equipment: Equipment;
  sets: string;
  reps: string;
  time: string;
  frequency: string;
  instructions: string[];
  keyPoints: string[];
  contraindications: string;
  imageFileName: string;
  tags: string[];
  slug: string;
};

export type ImportRowStatus =
  | "ready"
  | "missing_required"
  | "missing_image"
  | "invalid_image_format"
  | "duplicate_name"
  | "already_exists"
  | "imported"
  | "updated"
  | "skipped"
  | "failed";

export type ValidatedImportRow = ExerciseImportRow & {
  status: ImportRowStatus;
  warnings: string[];
  errors: string[];
  /** True when the row blocks import (cannot proceed as-is). */
  isBlocking: boolean;
  /** Set during/after import with the resolved download URL. */
  imageUrl?: string;
  imagePath?: string;
};

export type ImportResult = {
  imported: number;
  updated: number;
  skipped: number;
  failed: number;
  missingImages: number;
  rows: Array<{
    rowNumber: number;
    exerciseName: string;
    slug: string;
    status: ImportRowStatus;
    warnings: string[];
    errors: string[];
  }>;
};

export type ParsedCsv = {
  rows: ExerciseImportRow[];
  parseErrors: string[];
  detectedHeaders: string[];
  missingRequired: string[];
};
