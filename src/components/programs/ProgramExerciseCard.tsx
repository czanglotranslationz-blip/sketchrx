"use client";

import { useState } from "react";
import type { ProgramExerciseItem } from "@/types/program";

type Props = {
  item: ProgramExerciseItem;
  idx: number;
  total: number;
  saving: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
  onSaveEdit: (edits: Partial<ProgramExerciseItem>) => Promise<void>;
};

function dosageSummary(item: ProgramExerciseItem): string {
  const parts = [
    item.sets ? `${item.sets} sets` : null,
    item.reps ? `${item.reps} reps` : null,
    item.frequency || null,
  ].filter(Boolean);
  return parts.join(" · ");
}

export function ProgramExerciseCard({
  item,
  idx,
  total,
  saving,
  onMoveUp,
  onMoveDown,
  onRemove,
  onSaveEdit,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [edits, setEdits] = useState<Partial<ProgramExerciseItem>>({});

  function startEdit() {
    setEdits({ sets: item.sets, reps: item.reps, frequency: item.frequency, notes: item.notes });
    setEditing(true);
  }

  async function handleSave() {
    await onSaveEdit(edits);
    setEditing(false);
    setEdits({});
  }

  const dosage = dosageSummary(item);

  return (
    <li className="paper-card rounded-xl overflow-hidden">
      {/* Main row */}
      <div className="flex items-start gap-3 p-4">
        {/* Order badge */}
        <span className="flex-shrink-0 w-6 h-6 rounded-full bg-paper border border-border flex items-center justify-center text-[10px] font-mono text-ink-muted mt-0.5">
          {idx + 1}
        </span>

        {/* Thumbnail */}
        {item.imageUrl ? (
          <div className="sketch-frame h-14 w-14 flex-shrink-0 rounded-lg p-1.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.imageUrl}
              alt=""
              className="h-full w-full object-contain"
            />
          </div>
        ) : (
          <div className="h-14 w-14 rounded-lg border border-dashed border-border bg-paper flex items-center justify-center flex-shrink-0">
            <span className="text-[10px] text-ink-muted/40 font-mono">img</span>
          </div>
        )}

        {/* Content */}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-ink leading-snug">{item.name}</p>
          <p className="text-xs text-ink-muted mt-0.5">
            {item.bodyArea}
            {item.equipment && item.equipment !== "None" ? ` · ${item.equipment}` : ""}
          </p>
          {dosage && <p className="text-xs text-ink-muted/80 mt-1 font-mono">{dosage}</p>}
          {item.notes?.trim() && (
            <p className="text-xs text-ink-muted italic mt-1 line-clamp-2">{item.notes}</p>
          )}
        </div>

        {/* Actions column */}
        <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
          {/* Reorder */}
          <div className="flex gap-1">
            <button
              type="button"
              disabled={saving || idx === 0}
              onClick={onMoveUp}
              className="rounded border border-border min-h-11 min-w-11 flex items-center justify-center text-sm text-ink-muted hover:text-ink hover:bg-paper disabled:opacity-30 transition"
              aria-label="Move up"
            >
              ↑
            </button>
            <button
              type="button"
              disabled={saving || idx === total - 1}
              onClick={onMoveDown}
              className="rounded border border-border min-h-11 min-w-11 flex items-center justify-center text-sm text-ink-muted hover:text-ink hover:bg-paper disabled:opacity-30 transition"
              aria-label="Move down"
            >
              ↓
            </button>
          </div>

          {/* Edit / Remove */}
          <div className="flex gap-1">
            <button
              type="button"
              onClick={editing ? () => setEditing(false) : startEdit}
              className="rounded border border-border px-3 text-xs font-medium text-ink-muted hover:text-ink hover:bg-paper-elevated transition min-h-11"
            >
              {editing ? "Close" : "Edit"}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={onRemove}
              className="rounded border border-red-200 px-3 text-xs text-red-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-40 transition min-h-11"
            >
              Remove
            </button>
          </div>
        </div>
      </div>

      {/* Edit panel */}
      {editing && (
        <div className="border-t border-border bg-paper p-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            {(["sets", "reps", "frequency"] as const).map((field) => (
              <div key={field}>
                <label className="block text-xs font-medium text-ink mb-1 capitalize">
                  {field}
                </label>
                <input
                  type="text"
                  value={String(edits[field] ?? "")}
                  onChange={(e) => setEdits((prev) => ({ ...prev, [field]: e.target.value }))}
                  className="w-full rounded border border-border bg-white px-2.5 py-1.5 text-sm outline-none focus:border-accent focus:ring-1 focus:ring-accent"
                />
              </div>
            ))}
          </div>
          <div>
            <label className="block text-xs font-medium text-ink mb-1">Notes</label>
            <textarea
              value={String(edits.notes ?? "")}
              onChange={(e) => setEdits((prev) => ({ ...prev, notes: e.target.value }))}
              rows={2}
              className="w-full rounded border border-border bg-white px-2.5 py-1.5 text-sm outline-none focus:border-accent focus:ring-1 focus:ring-accent resize-y"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover disabled:opacity-50 transition"
            >
              {saving ? "Saving…" : "Save changes"}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditing(false);
                setEdits({});
              }}
              className="rounded-md border border-border px-3 py-1.5 text-xs text-ink-muted hover:text-ink transition"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </li>
  );
}
