"use client";

import { useState } from "react";
import Link from "next/link";
import type { ExerciseProgram, ProgramMetadata } from "@/types/program";
import { formatRelativeTime } from "@/lib/formatRelativeTime";
import { formatProgramContext } from "@/lib/program-status";
import { validateHandoutLabel } from "@/lib/handout-label";
import { ProgramStatusBadge } from "./ProgramStatusBadge";
import { ProgramMetadataFields } from "./ProgramMetadataFields";
import { HandoutLabelField } from "./HandoutLabelField";

type Props = {
  program: ExerciseProgram;
  saving: boolean;
  onSave: (updates: {
    title: string;
    metadata: ProgramMetadata;
    patientLabel?: string;
  }) => Promise<void>;
  onMarkReviewed?: () => Promise<void>;
  markingReviewed?: boolean;
};

export function ProgramHeader({
  program,
  saving,
  onSave,
  onMarkReviewed,
  markingReviewed,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [titleEdit, setTitleEdit] = useState(program.title);
  const [metaEdit, setMetaEdit] = useState<ProgramMetadata>(program.metadata ?? {});
  const [labelEdit, setLabelEdit] = useState(program.patientLabel ?? "");
  const [labelConfirmWarning, setLabelConfirmWarning] = useState(false);

  const context = formatProgramContext(program);
  const needsReview = program.status !== "approved" && program.status !== "shared";

  function handleEdit() {
    setTitleEdit(program.title);
    setMetaEdit(program.metadata ?? {});
    setLabelEdit(program.patientLabel ?? "");
    setLabelConfirmWarning(false);
    setEditing(true);
  }

  async function handleSave() {
    const v = validateHandoutLabel(labelEdit);
    if (!v.ok) {
      alert(v.error);
      return;
    }
    if (v.warning && !labelConfirmWarning) {
      alert("Confirm you want to use this handout label, or shorten it to initials only.");
      return;
    }
    await onSave({
      title: titleEdit.trim() || program.title,
      metadata: metaEdit,
      patientLabel: v.normalized || undefined,
    });
    setEditing(false);
  }

  return (
    <div className="rounded-xl border border-border bg-paper-elevated p-5 shadow-sm">
      <div className="mb-3">
        <Link
          href="/programs"
          className="text-xs font-medium text-ink-muted hover:text-ink transition"
        >
          ← Back to Programs
        </Link>
      </div>

      {editing ? (
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-ink mb-1">Program title</label>
            <input
              type="text"
              value={titleEdit}
              onChange={(e) => setTitleEdit(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void handleSave();
              }}
              autoFocus
              className="w-full rounded border border-border bg-white px-3 py-2 text-sm outline-none focus:border-accent focus:ring-1 focus:ring-accent"
            />
          </div>

          <HandoutLabelField
            value={labelEdit}
            onChange={(val) => {
              setLabelEdit(val);
              const vv = validateHandoutLabel(val);
              if (!vv.warning) setLabelConfirmWarning(false);
            }}
            disabled={saving}
          />

          <ProgramMetadataFields value={metaEdit} onChange={setMetaEdit} disabled={saving} />

          <div className="flex gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-50 transition"
            >
              {saving ? "Saving…" : "Save"}
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="rounded-md border border-border px-3 py-2 text-sm text-ink-muted hover:text-ink hover:bg-paper-elevated transition"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="font-serif text-xl font-semibold text-ink leading-snug">
                {program.title}
              </h1>
              <ProgramStatusBadge program={program} />
            </div>

            <div className="flex items-center gap-2 flex-wrap mt-1.5">
              <span className="text-xs text-ink-muted font-mono">
                {program.items.length} exercise{program.items.length !== 1 ? "s" : ""}
              </span>
              <span className="text-ink-muted/40 text-xs">·</span>
              <span className="text-xs text-ink-muted font-mono">
                Updated {formatRelativeTime(program.updatedAt)}
              </span>
            </div>

            {context && (
              <p className="mt-1.5 text-xs text-ink-muted border-l-2 border-accent/30 pl-2">
                {context}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2 shrink-0">
            {needsReview && onMarkReviewed && (
              <button
                type="button"
                disabled={markingReviewed}
                onClick={() => void onMarkReviewed()}
                className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover disabled:opacity-50 transition"
              >
                {markingReviewed ? "Saving…" : "Mark as reviewed"}
              </button>
            )}
            <button
              type="button"
              onClick={handleEdit}
              className="rounded-md border border-border px-3 py-1.5 text-xs text-ink-muted hover:text-ink hover:bg-paper-elevated transition"
            >
              Edit details
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
