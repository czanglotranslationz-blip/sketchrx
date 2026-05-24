#!/usr/bin/env tsx
/**
 * CLI bulk exercise importer.
 *
 * Reads data/exercise-import/exercises.csv and data/exercise-import/images/
 * then uploads images to Firebase Storage and creates/updates Firestore docs
 * in `sharedExercises/{slug}`.
 *
 * Usage:
 *   npm run import:exercises -- --ownerUid=YOUR_FIREBASE_AUTH_UID --dry-run
 *   npm run import:exercises -- --ownerUid=YOUR_FIREBASE_AUTH_UID
 *   npm run import:exercises -- --ownerUid=YOUR_FIREBASE_AUTH_UID --overwrite
 *
 * --clinicId is accepted as a deprecated alias for --ownerUid.
 *
 * Required env vars (in .env.local or environment):
 *   FIREBASE_PROJECT_ID (or NEXT_PUBLIC_FIREBASE_PROJECT_ID)
 *   FIREBASE_CLIENT_EMAIL
 *   FIREBASE_PRIVATE_KEY
 *   FIREBASE_STORAGE_BUCKET (or NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET)
 *
 * Example exercises.csv header:
 *   exerciseName,category,bodyRegion,equipment,sets,reps,time,frequency,instructions,keyPoints,contraindications,imageFileName,tags
 */

import * as fs from "fs";
import * as path from "path";
import { config } from "dotenv";

// Load .env.local before any Firebase imports
config({ path: path.join(process.cwd(), ".env.local") });

import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { parseExerciseCsv } from "../src/lib/import/parseExerciseCsv";
import { validateExerciseImport, hasBlockingErrors } from "../src/lib/import/validateExerciseImport";
import { importExercises } from "../src/lib/import/importExercises";
import { uploadExerciseImageAdmin } from "../src/lib/import/uploadExerciseImageAdmin";
import type { ValidatedImportRow } from "../src/lib/import/types";

// ── Parse CLI flags ───────────────────────────────────────────────────────────

const args = process.argv.slice(2);

function flag(name: string): string | undefined {
  const arg = args.find((a) => a.startsWith(`--${name}=`));
  return arg?.split("=").slice(1).join("=");
}

function hasFlag(name: string): boolean {
  return args.some((a) => a === `--${name}`);
}

const ownerUid = flag("ownerUid") ?? flag("clinicId");
const dryRun = hasFlag("dry-run");
const overwriteExisting = hasFlag("overwrite");

if (!ownerUid) {
  console.error("Error: --ownerUid=YOUR_UID is required");
  console.error("  npm run import:exercises -- --ownerUid=YOUR_FIREBASE_AUTH_UID --dry-run");
  process.exit(1);
}

// ── Firebase Admin init ───────────────────────────────────────────────────────

function ensureInit() {
  if (getApps().length > 0) return;
  const projectId =
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim();
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.trim()?.replace(/\\n/g, "\n");

  if (projectId && clientEmail && privateKey) {
    initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
  } else if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    initializeApp();
  } else {
    console.error(
      "Error: Firebase Admin SDK not configured.\n" +
        "Set FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY in .env.local (or GOOGLE_APPLICATION_CREDENTIALS).",
    );
    process.exit(1);
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function buildImageFileMap(imageDir: string): Map<string, string> {
  const SUPPORTED = new Set([".png", ".jpg", ".jpeg", ".webp"]);
  const map = new Map<string, string>();
  if (!fs.existsSync(imageDir)) return map;

  for (const name of fs.readdirSync(imageDir)) {
    const ext = path.extname(name).toLowerCase();
    if (SUPPORTED.has(ext)) {
      map.set(name.toLowerCase(), path.join(imageDir, name));
    }
  }
  return map;
}

function printSummary(label: string, result: Awaited<ReturnType<typeof importExercises>>) {
  console.log(`\n── ${label} ──────────────────────────`);
  console.log(`  Imported:        ${result.imported}`);
  console.log(`  Updated:         ${result.updated}`);
  console.log(`  Skipped:         ${result.skipped}`);
  console.log(`  Failed:          ${result.failed}`);
  console.log(`  Missing images:  ${result.missingImages}`);

  const failed = result.rows.filter((r) => r.status === "failed" || r.status === "missing_image");
  if (failed.length > 0) {
    console.error("\nFailed rows:");
    for (const r of failed) {
      console.error(`  Row ${r.rowNumber}: ${r.exerciseName} — ${r.errors.join("; ")}`);
    }
  }
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  const csvPath = path.join(process.cwd(), "data/exercise-import/exercises.csv");
  const imageDir = path.join(process.cwd(), "data/exercise-import/images");

  if (!fs.existsSync(csvPath)) {
    console.error(`Error: CSV not found at ${csvPath}`);
    process.exit(1);
  }

  console.log(`\nMoveSketch bulk exercise import`);
  console.log(`  CSV:       ${csvPath}`);
  console.log(`  Images:    ${imageDir}`);
  console.log(`  Owner UID: ${ownerUid}`);
  console.log(`  Dry run:   ${dryRun}`);
  console.log(`  Overwrite: ${overwriteExisting}`);

  // ── Parse CSV ─────────────────────────────────────────────────────────────
  const csvText = fs.readFileSync(csvPath, "utf-8");
  const { rows, parseErrors, missingRequired } = parseExerciseCsv(csvText);

  if (parseErrors.length > 0) {
    console.warn("\nCSV parse warnings:");
    for (const e of parseErrors) console.warn(`  ${e}`);
  }
  if (missingRequired.length > 0) {
    console.error(`\nError: Missing required CSV columns: ${missingRequired.join(", ")}`);
    process.exit(1);
  }

  console.log(`\nParsed ${rows.length} rows.`);

  // ── Build image map ───────────────────────────────────────────────────────
  const imagePathMap = buildImageFileMap(imageDir);
  console.log(`Loaded ${imagePathMap.size} image files.`);

  // Convert path map to File-like map for validator (uses file names only)
  const imageFileMapForValidator = new Map<string, File>();
  for (const [name] of imagePathMap) {
    imageFileMapForValidator.set(name, new File([], name));
  }

  // ── Validate ──────────────────────────────────────────────────────────────
  ensureInit();
  const db = getFirestore();

  const existingSlugs = new Set<string>();
  for (const row of rows) {
    const snap = await db.doc(`sharedExercises/${row.slug}`).get();
    if (snap.exists) existingSlugs.add(row.slug);
  }

  const validatedRows = validateExerciseImport(rows, imageFileMapForValidator, existingSlugs);

  if (hasBlockingErrors(validatedRows)) {
    console.error("\nBlocking errors — fix these before importing:");
    for (const r of validatedRows.filter((r) => r.isBlocking)) {
      console.error(`  Row ${r.rowNumber} "${r.exerciseName}": ${r.errors.join("; ")}`);
    }
    process.exit(1);
  }

  // ── Run import ────────────────────────────────────────────────────────────
  const result = await importExercises({
    rows: validatedRows,
    ownerUid: ownerUid!,
    dryRun,
    overwriteExisting,

    resolveImageUrl: async (row: ValidatedImportRow) => {
      const localPath = imagePathMap.get(row.imageFileName.toLowerCase());
      if (!localPath) return null;
      try {
        const { imageUrl } = await uploadExerciseImageAdmin(row.slug, localPath);
        return imageUrl;
      } catch (e) {
        console.error(`  Image upload failed for "${row.exerciseName}": ${e instanceof Error ? e.message : e}`);
        return null;
      }
    },

    createDoc: async (slug, payload) => {
      await db.doc(`sharedExercises/${slug}`).set({
        ...payload,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
    },

    updateDoc: async (slug, payload) => {
      await db.doc(`sharedExercises/${slug}`).set(
        { ...payload, updatedAt: FieldValue.serverTimestamp() },
        { merge: true },
      );
    },

    docExists: async (slug) => {
      const snap = await db.doc(`sharedExercises/${slug}`).get();
      return snap.exists;
    },
  });

  printSummary(dryRun ? "Dry run summary" : "Import summary", result);

  if (!dryRun && (result.imported > 0 || result.updated > 0)) {
    // Write import log
    try {
      await db.collection(`clinics/${ownerUid}/importLogs`).add({
        type: "exercise-bulk-import",
        userId: ownerUid,
        dryRun,
        overwriteExisting,
        totalRows: rows.length,
        imported: result.imported,
        updated: result.updated,
        skipped: result.skipped,
        failed: result.failed,
        createdAt: FieldValue.serverTimestamp(),
      });
    } catch {
      console.warn("  (Import log write failed — non-fatal)");
    }
  }

  console.log("\nDone.");
  process.exit(result.failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error("Fatal error:", e);
  process.exit(1);
});
