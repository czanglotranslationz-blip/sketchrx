"use client";

import { useState } from "react";
import { generateProgramPdf } from "@/lib/pdf";
import { incrementMonthlyPdfExportCount, logDashboardActivity, updateProgram } from "@/lib/firestore";
import type { ExerciseProgram, PdfStyle } from "@/types/program";
import type { ClinicSettings } from "@/types/user";

type Props = {
  program: ExerciseProgram;
  clinicSettings: ClinicSettings;
  userId?: string;
  disabled?: boolean;
  pdfStyle?: PdfStyle;
  className?: string;
  /** Return false to cancel export (e.g. draft review gate). */
  onBeforeExport?: () => Promise<boolean>;
};

export function ProgramPdfExportButton({
  program,
  clinicSettings,
  userId,
  disabled,
  pdfStyle,
  className = "",
  onBeforeExport,
}: Props) {
  const [exporting, setExporting] = useState(false);

  async function handleExport() {
    if (program.items.length === 0) {
      alert("Add at least one exercise before exporting.");
      return;
    }
    if (onBeforeExport && !(await onBeforeExport())) return;

    setExporting(true);
    try {
      const style = pdfStyle ?? program.pdfStyle ?? "sketch_notebook";
      await generateProgramPdf({ program, clinicSettings, pdfStyle: style });
      if (userId) {
        const now = new Date();
        void Promise.all([
          updateProgram(userId, program.id, { exportedAt: now }),
          incrementMonthlyPdfExportCount(userId),
          logDashboardActivity(userId, { kind: "program_exported", label: program.title }),
        ]);
      }
    } catch (e) {
      alert(e instanceof Error ? e.message : "PDF export failed.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <button
      type="button"
      disabled={disabled || exporting || program.items.length === 0}
      onClick={() => void handleExport()}
      className={`rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-50 transition min-h-[44px] ${className}`}
    >
      {exporting ? "Preparing PDF…" : "Export Program PDF"}
    </button>
  );
}
