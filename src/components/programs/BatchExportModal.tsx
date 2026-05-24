"use client";

import { useState } from "react";
import type { ExerciseProgram } from "@/types/program";

export type BatchExportRow = {
  program: ExerciseProgram;
  ephemeralLabel: string;
  include: boolean;
};

type Props = {
  open: boolean;
  rows: BatchExportRow[];
  exporting: boolean;
  onRowsChange: (rows: BatchExportRow[]) => void;
  onExport: (omitAllLabels: boolean) => void;
  onClose: () => void;
};

export function BatchExportModal({
  open,
  rows,
  exporting,
  onRowsChange,
  onExport,
  onClose,
}: Props) {
  const [omitAllLabels, setOmitAllLabels] = useState(true);

  if (!open) return null;

  const included = rows.filter((r) => r.include);

  function setLabel(id: string, label: string) {
    onRowsChange(
      rows.map((r) => (r.program.id === id ? { ...r, ephemeralLabel: label } : r)),
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
      <div className="w-full max-w-lg max-h-[85vh] flex flex-col rounded-xl border border-border bg-paper-elevated shadow-lg">
        <div className="border-b border-border px-5 py-4 shrink-0">
          <h2 className="font-serif text-lg font-semibold text-ink">Batch export PDFs</h2>
          <p className="text-xs text-ink-muted mt-1">
            Labels below are for this export only — not saved unless already on the program.
          </p>
        </div>
        <div className="overflow-y-auto p-4 space-y-3 flex-1">
          <label className="flex items-center gap-2 text-sm text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={omitAllLabels}
              onChange={(e) => setOmitAllLabels(e.target.checked)}
              className="h-4 w-4 rounded border-border"
            />
            Omit handout labels on all PDFs in this batch
          </label>
          {rows.map((row) => (
            <div
              key={row.program.id}
              className="rounded-lg border border-border bg-paper p-3 space-y-2"
            >
              <label className="flex items-center gap-2 text-sm font-medium text-ink">
                <input
                  type="checkbox"
                  checked={row.include}
                  onChange={(e) =>
                    onRowsChange(
                      rows.map((r) =>
                        r.program.id === row.program.id
                          ? { ...r, include: e.target.checked }
                          : r,
                      ),
                    )
                  }
                  className="h-4 w-4 rounded border-border"
                />
                {row.program.title}
              </label>
              {row.include && !omitAllLabels && (
                <input
                  type="text"
                  value={row.ephemeralLabel}
                  onChange={(e) => setLabel(row.program.id, e.target.value)}
                  placeholder="Initials only (e.g. J.S.)"
                  maxLength={12}
                  className="w-full rounded border border-border bg-white px-2.5 py-1.5 text-sm outline-none focus:border-accent"
                />
              )}
            </div>
          ))}
        </div>
        <div className="border-t border-border px-5 py-4 flex gap-2 justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={exporting}
            className="rounded-md border border-border px-4 py-2 text-sm text-ink-muted hover:bg-paper transition"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={exporting || included.length === 0}
            onClick={() => onExport(omitAllLabels)}
            className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-50 transition"
          >
            {exporting
              ? "Exporting…"
              : `Download ZIP (${included.length} PDF${included.length !== 1 ? "s" : ""})`}
          </button>
        </div>
      </div>
    </div>
  );
}
