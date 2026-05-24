"use client";

import { useState, useCallback } from "react";
import { useAuth } from "@/lib/auth";
import { fetchAdminApi } from "@/lib/adminClient";
import { AdminSetupDocs, AdminShell } from "@/components/admin/AdminShell";
import { getDoc, doc } from "firebase/firestore";
import { getFirebaseDb } from "@/lib/firebase";
import { uploadExerciseImageFile } from "@/lib/storage";
import { parseExerciseCsv } from "@/lib/import/parseExerciseCsv";
import { validateExerciseImport, hasBlockingErrors } from "@/lib/import/validateExerciseImport";
import { ExerciseImportUploader } from "@/components/admin/ExerciseImportUploader";
import { ExerciseImportPreviewTable } from "@/components/admin/ExerciseImportPreviewTable";
import Papa from "papaparse";
import type { ParsedCsv, ValidatedImportRow, ImportResult } from "@/lib/import/types";

function SectionCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border bg-white p-6 shadow-sm">
      <h2 className="text-sm font-semibold uppercase tracking-widest text-ink-muted mb-4">
        {title}
      </h2>
      {children}
    </div>
  );
}

type Phase = "idle" | "validating" | "importing" | "done";

export function ImportExercisesAdminClient() {
  const { user, firebaseConfigured } = useAuth();

  // ── Upload state ──────────────────────────────────────────────────────────
  const [parsedCsv, setParsedCsv] = useState<ParsedCsv | null>(null);
  const [imageFileMap, setImageFileMap] = useState<Map<string, File>>(new Map());

  // ── Validation state ──────────────────────────────────────────────────────
  const [validatedRows, setValidatedRows] = useState<ValidatedImportRow[]>([]);
  const [existingSlugs, setExistingSlugs] = useState<Set<string>>(new Set());

  // ── Options ───────────────────────────────────────────────────────────────
  const [dryRun, setDryRun] = useState(true);
  const [overwriteExisting, setOverwriteExisting] = useState(false);

  // ── Run state ─────────────────────────────────────────────────────────────
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [progress, setProgress] = useState<{ uploaded: number; total: number } | null>(null);

  // ── Handlers ──────────────────────────────────────────────────────────────
  const handleCsvParsed = useCallback(
    (text: string, _filename: string) => {
      const parsed = parseExerciseCsv(text);
      setParsedCsv(parsed);
      // Quick local-only validation (no Firestore existence check yet)
      const validated = validateExerciseImport(parsed.rows, imageFileMap, new Set());
      setValidatedRows(validated);
      setExistingSlugs(new Set());
      setImportResult(null);
      setError(null);
    },
    [imageFileMap],
  );

  const handleImagesLoaded = useCallback(
    (map: Map<string, File>) => {
      setImageFileMap(map);
      if (parsedCsv) {
        const validated = validateExerciseImport(parsedCsv.rows, map, existingSlugs);
        setValidatedRows(validated);
      }
    },
    [parsedCsv, existingSlugs],
  );

  async function handleValidate() {
    if (!parsedCsv || parsedCsv.rows.length === 0) return;
    setPhase("validating");
    setError(null);

    try {
      const db = getFirebaseDb();
      const foundSlugs = new Set<string>();

      if (db) {
        // Batch existence checks — Firestore allows individual getDoc calls
        await Promise.all(
          parsedCsv.rows.map(async (row) => {
            const snap = await getDoc(doc(db, "sharedExercises", row.slug));
            if (snap.exists()) foundSlugs.add(row.slug);
          }),
        );
      }

      setExistingSlugs(foundSlugs);
      const validated = validateExerciseImport(parsedCsv.rows, imageFileMap, foundSlugs);
      setValidatedRows(validated);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Validation failed.");
    } finally {
      setPhase("idle");
    }
  }

  async function handleImport() {
    if (!parsedCsv || validatedRows.length === 0) return;

    const readyRows = validatedRows.filter((r) => !r.isBlocking);
    if (readyRows.length === 0) return;

    setPhase("importing");
    setError(null);
    setImportResult(null);
    setProgress({ uploaded: 0, total: readyRows.length });

    try {
      // ── Upload images client-side ─────────────────────────────────────────
      const rowsWithUrls: Array<ValidatedImportRow & { imageUrl?: string }> = [];
      let uploaded = 0;

      for (const row of readyRows) {
        const imageFile = imageFileMap.get(row.imageFileName.toLowerCase());
        let imageUrl: string | undefined;

        // Skip image upload on dry run — API will handle the dry-run logic
        if (!dryRun && imageFile) {
          try {
            const result = await uploadExerciseImageFile(row.slug, imageFile);
            imageUrl = result.imageUrl;
          } catch {
            // Will be caught row-level in the API
          }
        }

        uploaded++;
        setProgress({ uploaded, total: readyRows.length });
        rowsWithUrls.push({ ...row, imageUrl });
      }

      // ── Call API ──────────────────────────────────────────────────────────
      const ownerUid = user?.uid ?? "";
      const res = await fetchAdminApi("/api/admin/import-exercises", {
        method: "POST",
        json: {
          ownerUid,
          dryRun,
          overwriteExisting,
          rows: rowsWithUrls,
        },
      });

      const json = (await res.json()) as {
        ok?: boolean;
        result?: ImportResult;
        error?: string;
      };

      if (!res.ok) {
        throw new Error(json.error ?? `HTTP ${res.status}`);
      }

      if (json.result) {
        setImportResult(json.result);
        // Merge result statuses back into preview
        const statusMap = new Map(
          json.result.rows.map((r) => [r.rowNumber, r]),
        );
        setValidatedRows((prev) =>
          prev.map((r) => {
            const updated = statusMap.get(r.rowNumber);
            if (!updated) return r;
            return { ...r, status: updated.status, warnings: updated.warnings, errors: updated.errors };
          }),
        );
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Import failed.");
    } finally {
      setPhase("done");
      setProgress(null);
    }
  }

  function downloadFailedCsv() {
    if (!importResult) return;
    const failed = importResult.rows.filter(
      (r) => r.status === "failed" || r.status === "missing_image",
    );
    if (failed.length === 0) return;
    const csv = Papa.unparse(
      failed.map((r) => ({
        rowNumber: r.rowNumber,
        exerciseName: r.exerciseName,
        slug: r.slug,
        status: r.status,
        errors: r.errors.join("; "),
        warnings: r.warnings.join("; "),
      })),
    );
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "import-failed-rows.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  const blocking = hasBlockingErrors(validatedRows);
  const isRunning = phase === "validating" || phase === "importing";
  const hasRows = validatedRows.length > 0;
  const failedCount = importResult ? importResult.failed : 0;

  if (!firebaseConfigured || !user) {
    return null;
  }

  return (
    <AdminShell
      title="Import exercises"
      description="Bulk-import exercise images and metadata from a CSV file into the shared exercise library."
    >
      <div className="space-y-6">
        {/* Section 1: Upload */}
        <SectionCard title="Upload CSV &amp; images">
          <ExerciseImportUploader
            parsedCsv={parsedCsv}
            imageFileMap={imageFileMap}
            onCsvParsed={handleCsvParsed}
            onImagesLoaded={handleImagesLoaded}
          />
        </SectionCard>

        {/* Section 2: Validation preview */}
        {hasRows && (
          <SectionCard title="Validation preview">
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm text-ink-muted">
                {validatedRows.length} row{validatedRows.length !== 1 ? "s" : ""}
                {blocking && (
                  <span className="ml-2 text-red-600 font-medium">
                    — {validatedRows.filter((r) => r.isBlocking).length} blocking error{validatedRows.filter((r) => r.isBlocking).length !== 1 ? "s" : ""}
                  </span>
                )}
              </p>
              <button
                onClick={() => void handleValidate()}
                disabled={isRunning}
                className="text-xs rounded-lg border border-border px-3 py-1.5 font-medium text-ink-muted hover:bg-paper transition-colors disabled:opacity-40"
              >
                {phase === "validating" ? "Checking Firestore…" : "Check existing in Firestore"}
              </button>
            </div>
            <ExerciseImportPreviewTable rows={validatedRows} />
          </SectionCard>
        )}

        {/* Section 3: Import options */}
        {hasRows && (
          <SectionCard title="Import options">
            <div className="space-y-4">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={dryRun}
                  onChange={(e) => setDryRun(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-border accent-accent"
                />
                <div>
                  <p className="text-sm font-medium text-ink">Dry run only</p>
                  <p className="text-xs text-ink-muted mt-0.5">
                    Validate everything and show what would be imported — no writes to Firestore or Storage.
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={overwriteExisting}
                  onChange={(e) => setOverwriteExisting(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-border accent-accent"
                />
                <div>
                  <p className="text-sm font-medium text-ink">Overwrite existing exercises</p>
                  <p className="text-xs text-ink-muted mt-0.5">
                    Update exercise docs that already exist in Firestore. By default, existing exercises are skipped.
                  </p>
                </div>
              </label>
            </div>
          </SectionCard>
        )}

        {/* Section 4: Action + errors */}
        {hasRows && (
          <div className="flex flex-col gap-3">
            {error && (
              <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            {progress && (
              <p className="text-sm text-ink-muted">
                Uploading images… {progress.uploaded} / {progress.total}
              </p>
            )}

            <div className="flex gap-3 flex-wrap">
              <button
                onClick={() => void handleImport()}
                disabled={isRunning || blocking}
                className="rounded-lg bg-accent px-5 py-2.5 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-50 transition-colors"
              >
                {phase === "importing"
                  ? "Importing…"
                  : dryRun
                    ? "Run dry run"
                    : "Import exercises"}
              </button>

              {failedCount > 0 && (
                <button
                  onClick={downloadFailedCsv}
                  className="rounded-lg border border-border px-5 py-2.5 text-sm font-medium text-ink-muted hover:bg-paper transition-colors"
                >
                  Download failed rows CSV
                </button>
              )}
            </div>

            {blocking && (
              <p className="text-xs text-red-600">
                Fix all blocking errors before importing.
              </p>
            )}
          </div>
        )}

        {/* Section 5: Import summary */}
        {importResult && (
          <SectionCard title={dryRun ? "Dry run summary" : "Import summary"}>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {[
                { label: "Imported", value: importResult.imported, color: "text-green-700" },
                { label: "Updated", value: importResult.updated, color: "text-blue-700" },
                { label: "Skipped (existing)", value: importResult.skipped, color: "text-neutral-600" },
                { label: "Failed", value: importResult.failed, color: "text-red-700" },
                { label: "Missing images", value: importResult.missingImages, color: "text-amber-700" },
              ].map(({ label, value, color }) => (
                <div key={label} className="rounded-lg border border-border p-4">
                  <p className={`text-2xl font-semibold tabular-nums ${color}`}>{value}</p>
                  <p className="text-xs text-ink-muted mt-0.5">{label}</p>
                </div>
              ))}
            </div>
            {dryRun && (
              <p className="mt-4 text-xs text-ink-muted">
                This was a dry run — no data was written. Uncheck "Dry run only" and run again to import.
              </p>
            )}
          </SectionCard>
        )}

        <AdminSetupDocs />
        <p className="text-xs font-semibold text-ink uppercase tracking-wide">CLI import (large batches)</p>
        <pre className="text-xs font-mono bg-gray-50 border border-gray-200 rounded p-3 overflow-x-auto">
          {`# Place exercises.csv and images/ under data/exercise-import/
npm run import:exercises -- --ownerUid=YOUR_UID --dry-run
npm run import:exercises -- --ownerUid=YOUR_UID`}
        </pre>
      </div>
    </AdminShell>
  );
}
