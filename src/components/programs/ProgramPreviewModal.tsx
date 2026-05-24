"use client";

import { useEffect } from "react";
import type { ExerciseProgram, PdfStyle } from "@/types/program";
import type { ClinicSettings } from "@/types/user";
import { ProgramHandoutContent } from "./ProgramHandoutContent";
import { ProgramPdfExportButton } from "@/components/ProgramPdfExportButton";

type Props = {
  program: ExerciseProgram;
  clinicSettings: ClinicSettings;
  onClose: () => void;
  userId?: string;
};

export function ProgramPreviewModal({ program, clinicSettings, onClose, userId }: Props) {
  // Trap focus / close on Escape
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const style: PdfStyle = program.pdfStyle ?? "sketch_notebook";

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal
      aria-label="Handout preview"
    >
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-4 bg-paper border-b border-border px-4 py-3 shrink-0">
        <div className="flex items-center gap-3">
          <h2 className="font-serif text-base font-semibold text-ink">Handout preview</h2>
          <span className="text-[10px] text-ink-muted font-mono border border-border rounded px-1.5 py-0.5">
            {style.replace("_", " ")}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <ProgramPdfExportButton
            program={program}
            clinicSettings={clinicSettings}
            userId={userId}
            pdfStyle={style}
            className="text-xs min-h-11"
          />
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-11 min-w-11 items-center justify-center rounded-full border border-border bg-white text-ink-muted shadow-sm transition hover:bg-paper-elevated hover:text-ink focus:outline-none focus:ring-2 focus:ring-accent/40"
            aria-label="Close preview"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
              <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round"/>
            </svg>
          </button>
        </div>
      </div>

      {/* Preview scroll area */}
      <div className="flex-1 overflow-y-auto py-8 px-4">
        <div className="mx-auto max-w-2xl">
          {/* Paper sheet */}
          <div className="paper-stack rounded">
            <div className="rounded overflow-hidden border border-border bg-[#fffdf7]">
              <ProgramHandoutContent
                program={program}
                clinicSettings={clinicSettings}
                pdfStyle={style}
              />
            </div>
          </div>

          {program.items.length > 8 && (
            <p className="text-center text-xs text-ink-muted font-mono mt-4">
              PDF may span multiple pages depending on image sizes and content length.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
