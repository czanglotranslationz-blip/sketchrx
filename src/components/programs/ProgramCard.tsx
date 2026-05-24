"use client";

import { useState } from "react";
import Link from "next/link";
import type { ExerciseProgram } from "@/types/program";
import { formatRelativeTime } from "@/lib/formatRelativeTime";
import { formatProgramContext } from "@/lib/program-status";
import { formatShareExpiry, isShareExpired } from "@/lib/share-expiry";
import { ProgramStatusBadge } from "./ProgramStatusBadge";
import { ProgramCoverPreview } from "./ProgramCoverPreview";

type Props = {
  program: ExerciseProgram;
  onArchive?: (program: ExerciseProgram) => Promise<void>;
  onDelete?: (program: ExerciseProgram) => Promise<void>;
  onExport?: (program: ExerciseProgram) => Promise<void>;
  onRevokeShare?: (program: ExerciseProgram) => Promise<void>;
  selectable?: boolean;
  selected?: boolean;
  onSelectChange?: (selected: boolean) => void;
  muted?: boolean;
};

export function ProgramCard({
  program,
  onArchive,
  onDelete,
  onExport,
  onRevokeShare,
  selectable = false,
  selected = false,
  onSelectChange,
  muted = false,
}: Props) {
  const [exporting, setExporting] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showMore, setShowMore] = useState(false);

  const context = formatProgramContext(program);
  const shareActive = program.shareEnabled && program.shareToken;
  const shareExpired = shareActive && isShareExpired(program.shareExpiresAt);

  async function handleExport() {
    if (!onExport) return;
    setExporting(true);
    try {
      await onExport(program);
    } finally {
      setExporting(false);
    }
  }

  async function handleArchive() {
    if (!onArchive) return;
    setShowMore(false);
    setArchiving(true);
    try {
      await onArchive(program);
    } finally {
      setArchiving(false);
    }
  }

  async function handleDelete() {
    if (!onDelete) return;
    if (!confirm(`Delete "${program.title}"? This cannot be undone.`)) return;
    setShowMore(false);
    setDeleting(true);
    try {
      await onDelete(program);
    } finally {
      setDeleting(false);
    }
  }

  const isBusy = exporting || archiving || deleting;

  return (
    <article
      className={`paper-stack rounded-xl hover-lift ${muted ? "opacity-60" : ""}`}
    >
      {/* Inner wrapper clips children to border-radius; outer article is left open for pseudo-stack layers */}
      <div className="rounded-xl overflow-hidden border border-border bg-[#fffdf7] flex flex-col h-full">
      {/* Cover strip */}
      <div className="p-4 border-b border-border bg-paper">
        <ProgramCoverPreview items={program.items} />
      </div>

      {/* Card body */}
      <div className="flex-1 p-4 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <h3 className="font-serif text-base font-semibold text-ink leading-snug truncate">
              {program.title}
            </h3>
            <div className="flex items-center gap-2 flex-wrap mt-1">
              <span className="text-xs text-ink-muted font-mono">
                {program.items.length} exercise{program.items.length !== 1 ? "s" : ""}
              </span>
              <span className="text-ink-muted/40 text-xs">·</span>
              <span className="text-xs text-ink-muted font-mono">
                {formatRelativeTime(program.updatedAt)}
              </span>
            </div>
          </div>
          <ProgramStatusBadge program={program} className="shrink-0 mt-0.5" />
        </div>

        {context && (
          <p className="text-xs text-ink-muted border-l-2 border-accent/30 pl-2">
            {context}
          </p>
        )}
        {shareActive && (
          <p
            className={`text-[11px] font-mono ${
              shareExpired ? "text-red-600" : "text-blue-700"
            }`}
          >
            Link {shareExpired ? "expired" : "active"} · {formatShareExpiry(program.shareExpiresAt)}
          </p>
        )}
      </div>

      {/* Actions */}
      <div className="px-4 pb-4 flex flex-col gap-2">
        {selectable && (
          <label className="flex items-center gap-2 text-xs text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={selected}
              onChange={(e) => onSelectChange?.(e.target.checked)}
              className="h-4 w-4 rounded border-border"
            />
            Select for batch export
          </label>
        )}
        <Link
          href={`/programs/${program.id}`}
          className="flex items-center justify-center rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-white hover:bg-accent-hover transition min-h-[44px]"
        >
          Open program
        </Link>

        <div className="flex gap-2">
          {onExport && (
            <button
              type="button"
              disabled={isBusy || program.items.length === 0}
              onClick={() => void handleExport()}
              className="flex-1 rounded-md border border-border bg-paper px-3 py-2 text-xs font-medium text-ink hover:bg-paper-elevated disabled:opacity-50 transition min-h-[44px]"
            >
              {exporting ? "Preparing…" : "Export PDF"}
            </button>
          )}

          {onRevokeShare && shareActive && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void onRevokeShare(program)}
              className="flex-1 rounded-md border border-red-200 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50 transition min-h-[44px]"
            >
              Revoke link
            </button>
          )}

          {(onArchive ?? onDelete) && (
            <div className="relative" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setShowMore(false); }}>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setShowMore((v) => !v)}
                className="rounded-md border border-border bg-paper px-3 py-2 text-xs font-medium text-ink-muted hover:text-ink hover:bg-paper-elevated disabled:opacity-50 transition min-h-[44px]"
                aria-label="More actions"
                aria-expanded={showMore}
              >
                ···
              </button>
              {showMore && (
                <div className="absolute top-full right-0 mt-1.5 z-10 w-36 rounded-lg border border-border bg-white shadow-lg py-1">
                  {onArchive && (
                    <button
                      type="button"
                      disabled={archiving}
                      onClick={() => void handleArchive()}
                      className="w-full text-left px-3.5 py-2 text-xs text-ink hover:bg-paper-elevated disabled:opacity-50 transition"
                    >
                      {archiving ? "Archiving…" : "Archive"}
                    </button>
                  )}
                  {onDelete && (
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => void handleDelete()}
                      className="w-full text-left px-3.5 py-2 text-xs text-red-500 hover:bg-red-50 disabled:opacity-50 transition"
                    >
                      {deleting ? "Deleting…" : "Delete"}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      </div>
    </article>
  );
}
