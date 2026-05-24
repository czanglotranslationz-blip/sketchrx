"use client";

import type { ValidatedImportRow } from "@/lib/import/types";
import { ImportStatusBadge } from "./ImportStatusBadge";

type Props = {
  rows: ValidatedImportRow[];
};

export function ExerciseImportPreviewTable({ rows }: Props) {
  if (rows.length === 0) {
    return (
      <p className="text-sm text-ink-muted py-4 text-center">
        No rows to preview. Upload a CSV to begin.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border bg-paper-elevated">
            <th className="px-3 py-3 text-left font-medium text-ink-muted w-10">#</th>
            <th className="px-3 py-3 text-left font-medium text-ink">Exercise name</th>
            <th className="px-3 py-3 text-left font-medium text-ink-muted">Category</th>
            <th className="px-3 py-3 text-left font-medium text-ink-muted">Body region</th>
            <th className="px-3 py-3 text-left font-medium text-ink-muted">Image file</th>
            <th className="px-3 py-3 text-left font-medium text-ink-muted">Status</th>
            <th className="px-3 py-3 text-left font-medium text-ink-muted">Notes</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((row) => (
            <tr
              key={row.rowNumber}
              className={`bg-white hover:bg-paper transition-colors ${
                row.isBlocking ? "opacity-75" : ""
              }`}
            >
              <td className="px-3 py-3 font-mono text-xs text-ink-muted">{row.rowNumber}</td>
              <td className="px-3 py-3 font-medium text-ink max-w-[200px]">
                <span className="block truncate">{row.exerciseName || <em className="text-red-400">missing</em>}</span>
                <span className="block text-[10px] text-ink-muted font-mono mt-0.5">{row.slug}</span>
              </td>
              <td className="px-3 py-3 text-ink-muted max-w-[120px]">
                <span className="block truncate">{row.category || "—"}</span>
              </td>
              <td className="px-3 py-3 text-ink-muted">
                <span>{row.bodyRegion || "—"}</span>
                {row.bodyArea === null && row.bodyRegion && (
                  <span className="block text-[10px] text-red-500 mt-0.5">unmapped</span>
                )}
              </td>
              <td className="px-3 py-3 font-mono text-xs text-ink-muted max-w-[160px]">
                <span className="block truncate">{row.imageFileName || "—"}</span>
              </td>
              <td className="px-3 py-3">
                <ImportStatusBadge status={row.status} />
              </td>
              <td className="px-3 py-3 max-w-[240px]">
                {row.errors.length > 0 && (
                  <ul className="space-y-0.5">
                    {row.errors.map((e, i) => (
                      <li key={i} className="text-[11px] text-red-600">{e}</li>
                    ))}
                  </ul>
                )}
                {row.warnings.length > 0 && (
                  <ul className="space-y-0.5 mt-1">
                    {row.warnings.map((w, i) => (
                      <li key={i} className="text-[11px] text-amber-600">{w}</li>
                    ))}
                  </ul>
                )}
                {row.errors.length === 0 && row.warnings.length === 0 && (
                  <span className="text-ink-muted text-[11px]">—</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
