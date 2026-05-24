"use client";

import type { Exercise } from "@/types/exercise";
import { BODY_AREAS, EQUIPMENT_OPTIONS } from "@/types/exercise";

export type ExerciseFormValues = Pick<
  Exercise,
  | "name"
  | "bodyArea"
  | "equipment"
  | "instructions"
  | "sets"
  | "reps"
  | "frequency"
  | "notes"
  | "tags"
  | "folder"
  | "status"
  | "approved"
> & {
  keyPoints?: string[];
};

type Props = {
  values: ExerciseFormValues;
  editable?: boolean;
  showStatus?: boolean;
  showKeyPoints?: boolean;
  onChange: (values: ExerciseFormValues) => void;
};

export function ExerciseFormFields({
  values,
  editable = true,
  showStatus = false,
  showKeyPoints = false,
  onChange,
}: Props) {
  function setField<K extends keyof ExerciseFormValues>(
    key: K,
    value: ExerciseFormValues[K],
  ) {
    onChange({ ...values, [key]: value });
  }

  function handleInstructionChange(index: number, value: string) {
    const updated = [...values.instructions];
    updated[index] = value;
    setField("instructions", updated);
  }

  return (
    <div className="space-y-5">
      <div>
        <label className="block text-xs font-medium text-ink mb-1">Exercise name</label>
        <input
          type="text"
          value={values.name}
          readOnly={!editable}
          onChange={(e) => editable && setField("name", e.target.value)}
          className={`w-full rounded border border-border px-3 py-2 text-sm outline-none ${
            editable
              ? "bg-white focus:border-accent focus:ring-1 focus:ring-accent"
              : "bg-paper text-ink-muted cursor-default"
          }`}
        />
      </div>

      {showStatus && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-ink mb-1">Status</label>
            <select
              value={values.status}
              disabled={!editable}
              onChange={(e) =>
                editable &&
                setField("status", e.target.value as ExerciseFormValues["status"])
              }
              className="w-full rounded border border-border px-3 py-2 text-sm bg-white"
            >
              <option value="approved">Approved</option>
              <option value="draft">Draft</option>
              <option value="archived">Archived</option>
            </select>
          </div>
          <label className="flex items-center gap-2 pt-6 cursor-pointer">
            <input
              type="checkbox"
              checked={values.approved}
              disabled={!editable}
              onChange={(e) => editable && setField("approved", e.target.checked)}
              className="h-4 w-4 rounded border-border accent-accent"
            />
            <span className="text-sm text-ink">Approved flag</span>
          </label>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-medium text-ink mb-1">Body area</label>
          <select
            value={values.bodyArea}
            disabled={!editable}
            onChange={(e) =>
              editable && setField("bodyArea", e.target.value as ExerciseFormValues["bodyArea"])
            }
            className="w-full rounded border border-border px-3 py-2 text-sm bg-white"
          >
            {BODY_AREAS.map((area) => (
              <option key={area} value={area}>
                {area}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-ink mb-1">Equipment</label>
          <select
            value={values.equipment}
            disabled={!editable}
            onChange={(e) =>
              editable && setField("equipment", e.target.value as ExerciseFormValues["equipment"])
            }
            className="w-full rounded border border-border px-3 py-2 text-sm bg-white"
          >
            {EQUIPMENT_OPTIONS.map((eq) => (
              <option key={eq} value={eq}>
                {eq}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-ink mb-1">Instructions</label>
        <ol className="space-y-1.5">
          {values.instructions.map((step, i) => (
            <li key={i} className="flex gap-2 items-center">
              <span className="text-xs text-ink-muted w-5 shrink-0 text-right">{i + 1}.</span>
              <input
                type="text"
                value={step}
                readOnly={!editable}
                onChange={(e) => editable && handleInstructionChange(i, e.target.value)}
                className={`flex-1 rounded border border-border px-2.5 py-1.5 text-sm outline-none ${
                  editable
                    ? "bg-white focus:border-accent focus:ring-1 focus:ring-accent"
                    : "bg-paper text-ink-muted cursor-default"
                }`}
              />
              {editable && (
                <button
                  type="button"
                  onClick={() =>
                    setField(
                      "instructions",
                      values.instructions.filter((_, idx) => idx !== i),
                    )
                  }
                  className="text-xs text-red-400 hover:text-red-600 transition"
                  aria-label="Remove step"
                >
                  ✕
                </button>
              )}
            </li>
          ))}
        </ol>
        {editable && (
          <button
            type="button"
            onClick={() => setField("instructions", [...values.instructions, ""])}
            className="mt-2 text-xs font-medium text-accent hover:underline transition"
          >
            + Add step
          </button>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {(["sets", "reps", "frequency"] as const).map((field) => (
          <div key={field}>
            <label className="block text-xs font-medium text-ink mb-1 capitalize">{field}</label>
            <input
              type="text"
              value={values[field]}
              readOnly={!editable}
              onChange={(e) => editable && setField(field, e.target.value)}
              className={`w-full rounded border border-border px-2.5 py-1.5 text-sm outline-none ${
                editable
                  ? "bg-white focus:border-accent focus:ring-1 focus:ring-accent"
                  : "bg-paper text-ink-muted cursor-default"
              }`}
            />
          </div>
        ))}
      </div>

      {showKeyPoints && (
        <div>
          <label className="block text-xs font-medium text-ink mb-1">Key points</label>
          <ol className="space-y-1.5">
            {(values.keyPoints ?? []).map((point, i) => (
              <li key={i} className="flex gap-2 items-center">
                <span className="text-xs text-ink-muted w-5 shrink-0 text-right">{i + 1}.</span>
                <input
                  type="text"
                  value={point}
                  readOnly={!editable}
                  onChange={(e) => {
                    if (!editable) return;
                    const updated = [...(values.keyPoints ?? [])];
                    updated[i] = e.target.value;
                    setField("keyPoints", updated);
                  }}
                  className="flex-1 rounded border border-border px-2.5 py-1.5 text-sm bg-white outline-none focus:border-accent focus:ring-1 focus:ring-accent"
                />
                {editable && (
                  <button
                    type="button"
                    onClick={() =>
                      setField(
                        "keyPoints",
                        (values.keyPoints ?? []).filter((_, idx) => idx !== i),
                      )
                    }
                    className="text-xs text-red-400 hover:text-red-600"
                    aria-label="Remove key point"
                  >
                    ✕
                  </button>
                )}
              </li>
            ))}
          </ol>
          {editable && (
            <button
              type="button"
              onClick={() => setField("keyPoints", [...(values.keyPoints ?? []), ""])}
              className="mt-2 text-xs font-medium text-accent hover:underline"
            >
              + Add key point
            </button>
          )}
        </div>
      )}

      <div>
        <label className="block text-xs font-medium text-ink mb-1">Notes</label>
        <textarea
          value={values.notes}
          readOnly={!editable}
          onChange={(e) => editable && setField("notes", e.target.value)}
          rows={3}
          className={`w-full rounded border border-border px-3 py-2 text-sm outline-none resize-y ${
            editable
              ? "bg-white focus:border-accent focus:ring-1 focus:ring-accent"
              : "bg-paper text-ink-muted cursor-default"
          }`}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-medium text-ink mb-1">Tags (comma-separated)</label>
          <input
            type="text"
            value={(values.tags ?? []).join(", ")}
            readOnly={!editable}
            onChange={(e) =>
              editable &&
              setField(
                "tags",
                e.target.value
                  .split(",")
                  .map((t) => t.trim())
                  .filter(Boolean),
              )
            }
            className="w-full rounded border border-border px-3 py-2 text-sm bg-white"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-ink mb-1">Folder</label>
          <input
            type="text"
            value={values.folder ?? ""}
            readOnly={!editable}
            onChange={(e) => editable && setField("folder", e.target.value)}
            className="w-full rounded border border-border px-3 py-2 text-sm bg-white"
          />
        </div>
      </div>
    </div>
  );
}
