"use client";

import { useState } from "react";
import type { ExerciseAttachment } from "@/types/exercise";

type Props = {
  attachments: ExerciseAttachment[];
  onChange: (attachments: ExerciseAttachment[]) => void;
  disabled?: boolean;
};

type DraftAttachment = {
  label: string;
  url: string;
  type: ExerciseAttachment["type"];
  clinicianApproved: boolean;
};

const EMPTY_DRAFT: DraftAttachment = {
  label: "",
  url: "",
  type: "website",
  clinicianApproved: false,
};

function isValidUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

export function AttachmentEditor({ attachments, onChange, disabled }: Props) {
  const [draft, setDraft] = useState<DraftAttachment>(EMPTY_DRAFT);
  const [urlError, setUrlError] = useState("");
  const [adding, setAdding] = useState(false);

  function handleAddClick() {
    setAdding(true);
    setDraft(EMPTY_DRAFT);
    setUrlError("");
  }

  function handleCancel() {
    setAdding(false);
    setUrlError("");
  }

  function handleSave() {
    if (!draft.label.trim()) {
      setUrlError("Please enter a label.");
      return;
    }
    if (!isValidUrl(draft.url.trim())) {
      setUrlError("Please enter a valid https:// URL.");
      return;
    }
    const attachment: ExerciseAttachment = {
      id: crypto.randomUUID(),
      label: draft.label.trim(),
      url: draft.url.trim(),
      type: draft.type,
      clinicianApproved: draft.clinicianApproved,
      createdAt: new Date(),
    };
    onChange([...attachments, attachment]);
    setAdding(false);
    setUrlError("");
  }

  function handleRemove(id: string) {
    onChange(attachments.filter((a) => a.id !== id));
  }

  function handleToggleApproved(id: string) {
    onChange(
      attachments.map((a) =>
        a.id === id ? { ...a, clinicianApproved: !a.clinicianApproved } : a,
      ),
    );
  }

  const TYPE_LABELS: Record<ExerciseAttachment["type"], string> = {
    video: "Video",
    website: "Website",
    other: "Other",
  };

  return (
    <div className="space-y-3">
      <p className="text-xs italic text-ink-muted rounded border border-amber-200 bg-amber-50 px-2.5 py-2">
        External links are provided at the clinician&apos;s discretion. Please confirm
        they are appropriate before sharing.
      </p>

      {attachments.length > 0 && (
        <ul className="space-y-2">
          {attachments.map((a) => (
            <li
              key={a.id}
              className="flex items-start gap-2 rounded-md border border-border bg-paper px-3 py-2 text-sm"
            >
              <div className="flex-1 min-w-0">
                <p className="font-medium text-ink truncate">{a.label}</p>
                <p className="text-xs text-ink-muted truncate">{a.url}</p>
                <div className="mt-1 flex items-center gap-2">
                  <span className="text-xs text-ink-muted">{TYPE_LABELS[a.type]}</span>
                  <label className="flex items-center gap-1 text-xs text-ink-muted cursor-pointer">
                    <input
                      type="checkbox"
                      checked={a.clinicianApproved}
                      onChange={() => handleToggleApproved(a.id)}
                      disabled={disabled}
                      className="rounded"
                    />
                    Clinician approved
                  </label>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleRemove(a.id)}
                disabled={disabled}
                className="shrink-0 text-xs text-red-500 hover:text-red-700 disabled:opacity-40 transition mt-0.5"
                aria-label={`Remove ${a.label}`}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      {adding ? (
        <div className="rounded-md border border-border bg-paper p-3 space-y-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-ink mb-1">Label</label>
              <input
                type="text"
                value={draft.label}
                onChange={(e) => setDraft((d) => ({ ...d, label: e.target.value }))}
                placeholder="e.g. Exercise video"
                className="w-full rounded border border-border bg-white px-2.5 py-1.5 text-sm outline-none focus:border-accent focus:ring-1 focus:ring-accent"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink mb-1">Type</label>
              <select
                value={draft.type}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    type: e.target.value as ExerciseAttachment["type"],
                  }))
                }
                className="w-full rounded border border-border bg-white px-2.5 py-1.5 text-sm outline-none focus:border-accent focus:ring-1 focus:ring-accent"
              >
                <option value="video">Video</option>
                <option value="website">Website</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-ink mb-1">URL</label>
            <input
              type="url"
              value={draft.url}
              onChange={(e) => {
                setDraft((d) => ({ ...d, url: e.target.value }));
                setUrlError("");
              }}
              placeholder="https://"
              className="w-full rounded border border-border bg-white px-2.5 py-1.5 text-sm outline-none focus:border-accent focus:ring-1 focus:ring-accent"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={draft.clinicianApproved}
              onChange={(e) =>
                setDraft((d) => ({ ...d, clinicianApproved: e.target.checked }))
              }
              className="rounded"
            />
            Mark as clinician approved
          </label>

          {urlError && (
            <p className="text-xs text-red-600 font-medium">{urlError}</p>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleSave}
              className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover transition"
            >
              Add Link
            </button>
            <button
              type="button"
              onClick={handleCancel}
              className="rounded-md border border-border px-3 py-1.5 text-xs text-ink-muted hover:text-ink hover:bg-paper-elevated transition"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={handleAddClick}
          disabled={disabled}
          className="text-xs font-medium text-accent hover:underline disabled:opacity-40 transition"
        >
          + Add link or video
        </button>
      )}
    </div>
  );
}
