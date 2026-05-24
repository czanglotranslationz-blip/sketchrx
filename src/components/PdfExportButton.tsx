"use client";

import { useState } from "react";
import type { Exercise } from "@/types/exercise";
import type { ClinicSettings } from "@/types/user";
import { generateExercisePdf } from "@/lib/pdf";

type Props = {
  exercise: Exercise;
  settings: ClinicSettings;
  className?: string;
  label?: string;
};

export function PdfExportButton({
  exercise,
  settings,
  className,
  label = "Export PDF",
}: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleExport() {
    setBusy(true);
    setError(null);
    try {
      await generateExercisePdf(exercise, settings);
    } catch (e) {
      setError(e instanceof Error ? e.message : "PDF export failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        disabled={busy}
        onClick={() => void handleExport()}
        className={
          className ??
          "rounded-md border border-border bg-paper px-4 py-2 text-sm font-medium text-ink hover:bg-paper-elevated disabled:opacity-50 transition"
        }
      >
        {busy ? "Preparing PDF…" : label}
      </button>
      {error && (
        <p className="mt-1 text-xs text-ink-muted" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
