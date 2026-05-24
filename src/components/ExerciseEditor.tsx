"use client";

import { useEffect, useState } from "react";
import { AttachmentEditor } from "@/components/AttachmentEditor";
import { ExerciseFormFields } from "@/components/ExerciseFormFields";
import { ExerciseStatusBadge } from "@/components/ExerciseStatusBadge";
import { getExerciseDisplayStatus } from "@/lib/exerciseDisplayStatus";
import { approveExercise, updateExercise } from "@/lib/firestore";
import {
  canEditExercise,
  exerciseUpdateOptions,
} from "@/lib/exercisePermissions";
import type { Exercise, ExerciseAttachment } from "@/types/exercise";

type Props = {
  exercise: Exercise;
  userId: string;
  onUpdated?: (exercise: Exercise) => void;
  onExportPdf?: () => void | Promise<void>;
  onGenerateAgain?: () => void;
  exporting?: boolean;
  /**
   * "create" hides the hero image (the preview panel renders it) and
   * adds a section heading so the editor reads as a distinct edit step.
   * "full" (default) renders the full standalone card including image.
   */
  variant?: "full" | "create";
};

export function ExerciseEditor({
  exercise,
  userId,
  onUpdated,
  onExportPdf,
  onGenerateAgain,
  exporting,
  variant = "full",
}: Props) {
  const [local, setLocal] = useState<Exercise>(exercise);
  const [saving, setSaving] = useState(false);
  const [approving, setApproving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saved, setSaved] = useState(false);

  const isUnsaved = exercise.id === "unsaved";
  const isDraft = local.status === "draft";
  const isApproved = local.status === "approved";
  const isOwner = canEditExercise(local, userId);
  const writeOptions = exerciseUpdateOptions(local);

  useEffect(() => {
    setLocal(exercise);
    setSaveError("");
    setSaved(false);
  }, [exercise]);

  function setField<K extends keyof Exercise>(key: K, value: Exercise[K]) {
    setSaved(false);
    setLocal((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSaveDraft() {
    if (isUnsaved || !isOwner) return;
    setSaving(true);
    setSaveError("");
    try {
      await updateExercise(
        userId,
        local.id,
        {
          name: local.name,
          instructions: local.instructions.filter((s) => s.trim()),
          sets: local.sets,
          reps: local.reps,
          frequency: local.frequency,
          notes: local.notes,
          attachments: local.attachments ?? [],
        },
        writeOptions,
      );
      const updated = { ...local, instructions: local.instructions.filter((s) => s.trim()) };
      setLocal(updated);
      onUpdated?.(updated);
      setSaved(true);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleApprove() {
    if (isUnsaved || !isOwner) return;
    setApproving(true);
    setSaveError("");
    try {
      await updateExercise(
        userId,
        local.id,
        {
          name: local.name,
          instructions: local.instructions.filter((s) => s.trim()),
          sets: local.sets,
          reps: local.reps,
          frequency: local.frequency,
          notes: local.notes,
          attachments: local.attachments ?? [],
        },
        writeOptions,
      );
      await approveExercise(userId, local.id, writeOptions);
      const updated: Exercise = {
        ...local,
        instructions: local.instructions.filter((s) => s.trim()),
        status: "approved",
        approved: true,
      };
      setLocal(updated);
      onUpdated?.(updated);
      setSaved(true);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "Approve failed.");
    } finally {
      setApproving(false);
    }
  }

  return (
    <div className="rounded-lg border border-border bg-paper-elevated shadow-sm overflow-hidden">
      {/* Image — hidden in create variant; the preview panel renders it */}
      {variant === "full" && local.imageUrl && (
        <div className="border-b border-border bg-white p-4 flex justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={local.imageUrl}
            alt={`Illustration of ${local.name}`}
            className="max-h-72 w-auto rounded object-contain"
          />
        </div>
      )}

      {variant === "create" && (
        <div className="border-b border-border px-5 py-3">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-ink-muted">
            Edit details
          </p>
        </div>
      )}

      <div className="p-5 space-y-5">
        {/* Status badge */}
        <div className="flex items-center gap-2">
          <ExerciseStatusBadge status={getExerciseDisplayStatus(local)} />
          {isDraft && (
            <p className="text-xs italic text-amber-700">
              This exercise has not yet been approved. Please review before giving it to a client.
            </p>
          )}
        </div>

        {!isOwner && (
          <p className="rounded-md border border-border bg-paper px-3 py-2 text-xs text-ink-muted">
            This exercise was created by another clinician. You can view it and add it to your programs, but only the creator can edit it.
          </p>
        )}

        <ExerciseFormFields
          editable={isOwner}
          values={{
            name: local.name,
            bodyArea: local.bodyArea,
            equipment: local.equipment,
            instructions: local.instructions,
            sets: local.sets,
            reps: local.reps,
            frequency: local.frequency,
            notes: local.notes,
            tags: local.tags,
            folder: local.folder,
            status: local.status,
            approved: local.approved,
          }}
          onChange={(values) => setLocal((prev) => ({ ...prev, ...values }))}
        />

        {/* Attachments */}
        {!isUnsaved && (
          <div>
            <p className="text-xs font-medium text-ink mb-2">Links &amp; attachments</p>
            <AttachmentEditor
              attachments={local.attachments ?? []}
              disabled={!isOwner}
              onChange={(attachments: ExerciseAttachment[]) =>
                setField("attachments", attachments)
              }
            />
          </div>
        )}

        {saveError && (
          <p className="text-xs text-red-600 font-medium">{saveError}</p>
        )}
        {saved && !saveError && (
          <p className="text-xs text-green-600 font-medium">Saved.</p>
        )}

        {/* Actions */}
        <div className="flex flex-wrap gap-2 pt-1 border-t border-border">
          {!isUnsaved && isOwner && (
            <>
              <button
                type="button"
                disabled={saving || approving}
                onClick={() => void handleSaveDraft()}
                className="rounded-md border border-border bg-paper px-4 py-2 text-sm font-medium text-ink hover:bg-paper-elevated disabled:opacity-50 transition"
              >
                {saving ? "Saving…" : "Save Draft"}
              </button>

              {!isApproved && (
                <button
                  type="button"
                  disabled={saving || approving}
                  onClick={() => void handleApprove()}
                  className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-50 transition"
                >
                  {approving ? "Approving…" : "Approve Exercise"}
                </button>
              )}
            </>
          )}

          {onExportPdf && (
            <button
              type="button"
              disabled={exporting}
              onClick={() => void onExportPdf()}
              className="rounded-md border border-border bg-paper px-4 py-2 text-sm font-medium text-ink hover:bg-paper-elevated disabled:opacity-50 transition"
            >
              {exporting ? "Preparing PDF…" : "Export PDF"}
            </button>
          )}

          {onGenerateAgain && (
            <button
              type="button"
              onClick={onGenerateAgain}
              className="rounded-md border border-border px-4 py-2 text-sm text-ink-muted hover:text-ink hover:bg-paper-elevated transition"
            >
              Generate Again
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
