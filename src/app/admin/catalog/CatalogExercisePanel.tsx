"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ExerciseFormFields,
  type ExerciseFormValues,
} from "@/components/ExerciseFormFields";
import { fetchAdminApi, fetchAdminFormData } from "@/lib/adminClient";
import type { CatalogExerciseJson } from "@/lib/admin/catalogAdmin";

export function toFormValues(ex: CatalogExerciseJson): ExerciseFormValues {
  return {
    name: ex.name,
    bodyArea: ex.bodyArea,
    equipment: ex.equipment,
    instructions: ex.instructions,
    keyPoints: ex.keyPoints ?? [],
    sets: ex.sets,
    reps: ex.reps,
    frequency: ex.frequency,
    notes: ex.notes,
    tags: ex.tags,
    folder: ex.folder,
    status: ex.status,
    approved: ex.approved,
  };
}

export const emptyCreateForm = (): ExerciseFormValues => ({
  name: "",
  bodyArea: "General",
  equipment: "None",
  instructions: [""],
  keyPoints: [],
  sets: "",
  reps: "",
  frequency: "",
  notes: "",
  tags: [],
  folder: "",
  status: "draft",
  approved: false,
});

function CatalogMetadataPanel({ ex }: { ex: CatalogExerciseJson }) {
  return (
    <dl className="grid gap-2 rounded-lg border border-border bg-paper-elevated p-3 text-xs sm:grid-cols-2">
      <div>
        <dt className="text-ink-muted">Slug</dt>
        <dd className="font-mono text-ink break-all">
          <Link
            href={`/admin/catalog/${encodeURIComponent(ex.id)}`}
            className="text-accent hover:underline"
          >
            {ex.id}
          </Link>
        </dd>
      </div>
      <div>
        <dt className="text-ink-muted">Created by</dt>
        <dd className="font-mono text-ink break-all">{ex.createdBy || "—"}</dd>
      </div>
      <div>
        <dt className="text-ink-muted">Style</dt>
        <dd className="text-ink">{ex.style}</dd>
      </div>
      <div>
        <dt className="text-ink-muted">Updated</dt>
        <dd className="text-ink">
          {ex.updatedAt ? new Date(ex.updatedAt).toLocaleString() : "—"}
        </dd>
      </div>
      <div className="sm:col-span-2">
        <dt className="text-ink-muted">Prompt</dt>
        <dd className="text-ink-muted break-words">{ex.prompt || "—"}</dd>
      </div>
      {ex.normalizedName && (
        <div className="sm:col-span-2">
          <dt className="text-ink-muted">Normalized name</dt>
          <dd className="font-mono text-ink-muted">{ex.normalizedName}</dd>
        </div>
      )}
    </dl>
  );
}

function ImageUploadSection({
  editing,
  imageUploading,
  onImageChange,
}: {
  editing: CatalogExerciseJson;
  imageUploading: boolean;
  onImageChange: (file: File) => void;
}) {
  return (
    <div className="flex flex-col items-center gap-2 border-b border-border pb-4">
      {editing.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={editing.imageUrl}
          alt={editing.name}
          className="max-h-48 rounded object-contain"
        />
      ) : (
        <div className="flex h-32 w-full max-w-xs items-center justify-center rounded-lg border border-dashed border-border bg-paper-elevated text-xs text-ink-muted">
          No image yet
        </div>
      )}
      <label className="cursor-pointer text-xs font-medium text-accent hover:underline">
        {imageUploading ? "Uploading…" : editing.imageUrl ? "Replace image" : "Upload image"}
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          disabled={imageUploading}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onImageChange(f);
          }}
        />
      </label>
      <p className="text-[10px] text-ink-muted">PNG, JPEG, or WebP · max 5 MB</p>
    </div>
  );
}

type EditPanelProps = {
  exercise: CatalogExerciseJson;
  onUpdated: (ex:  CatalogExerciseJson) => void;
  onArchived?: (ex: CatalogExerciseJson) => void;
  onDeleted?: () => void;
  onClose?: () => void;
  layout?: "modal" | "page";
};

export function CatalogExerciseEditPanel({
  exercise: initial,
  onUpdated,
  onArchived,
  onDeleted,
  onClose,
  layout = "modal",
}: EditPanelProps) {
  const router = useRouter();
  const [editing, setEditing] = useState(initial);
  const [form, setForm] = useState(() => toFormValues(initial));
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [imageUploading, setImageUploading] = useState(false);
  const [deleteStep, setDeleteStep] = useState<0 | 1>(0);

  async function handleSave() {
    setSaving(true);
    setSaveError(null);
    try {
      const res = await fetchAdminApi(`/api/admin/catalog/${encodeURIComponent(editing.id)}`, {
        method: "PATCH",
        json: {
          patch: {
            ...form,
            instructions: form.instructions.filter((s) => s.trim()),
            keyPoints: (form.keyPoints ?? []).filter((s) => s.trim()),
          },
        },
      });
      const json = (await res.json()) as { exercise?: CatalogExerciseJson; error?: string };
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      if (json.exercise) {
        setEditing(json.exercise);
        setForm(toFormValues(json.exercise));
        onUpdated(json.exercise);
      }
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleArchive() {
    if (!confirm(`Archive "${editing.name}"?`)) return;
    try {
      const res = await fetchAdminApi(
        `/api/admin/catalog/${encodeURIComponent(editing.id)}/archive`,
        { method: "POST", json: {} },
      );
      const json = (await res.json()) as { exercise?: CatalogExerciseJson; error?: string };
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      if (json.exercise) {
        onArchived?.(json.exercise);
        onClose?.();
      }
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "Archive failed.");
    }
  }

  async function handleRestore() {
    try {
      const res = await fetchAdminApi(
        `/api/admin/catalog/${encodeURIComponent(editing.id)}/restore`,
        { method: "POST", json: {} },
      );
      const json = (await res.json()) as { exercise?: CatalogExerciseJson; error?: string };
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      if (json.exercise) {
        setEditing(json.exercise);
        setForm(toFormValues(json.exercise));
        onUpdated(json.exercise);
      }
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "Restore failed.");
    }
  }

  async function handleDuplicate() {
    try {
      const res = await fetchAdminApi(
        `/api/admin/catalog/${encodeURIComponent(editing.id)}/duplicate`,
        { method: "POST", json: {} },
      );
      const json = (await res.json()) as { exercise?: CatalogExerciseJson; error?: string };
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      if (json.exercise) {
        router.push(`/admin/catalog/${encodeURIComponent(json.exercise.id)}`);
      }
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "Duplicate failed.");
    }
  }

  async function handleDelete() {
    if (deleteStep === 0) {
      setDeleteStep(1);
      return;
    }
    const typed = prompt(
      `This permanently deletes "${editing.name}". Type the slug "${editing.id}" to confirm:`,
    );
    if (typed !== editing.id) {
      setDeleteStep(0);
      if (typed !== null) setSaveError("Delete cancelled — slug did not match.");
      return;
    }
    try {
      const res = await fetchAdminApi(
        `/api/admin/catalog/${encodeURIComponent(editing.id)}`,
        { method: "DELETE" },
      );
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      onDeleted?.();
      if (layout === "page") {
        router.push("/admin/catalog");
      } else {
        onClose?.();
      }
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "Delete failed.");
      setDeleteStep(0);
    }
  }

  async function handleImageChange(file: File) {
    setImageUploading(true);
    setSaveError(null);
    try {
      const fd = new FormData();
      fd.set("file", file);
      const res = await fetchAdminFormData(
        `/api/admin/catalog/${encodeURIComponent(editing.id)}/image`,
        fd,
      );
      const json = (await res.json()) as { exercise?: CatalogExerciseJson; error?: string };
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      if (json.exercise) {
        setEditing(json.exercise);
        onUpdated(json.exercise);
      }
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "Image upload failed.");
    } finally {
      setImageUploading(false);
    }
  }

  const header = (
    <div className="flex shrink-0 items-center justify-between border-b border-border px-4 py-3">
      <p className="font-serif font-semibold text-sm text-ink">Edit: {editing.name}</p>
      <div className="flex items-center gap-2">
        {layout === "page" && (
          <Link
            href="/admin/catalog"
            className="rounded-full border border-border px-3 py-1 text-xs text-ink-muted hover:bg-paper-elevated"
          >
            Back to list
          </Link>
        )}
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-border px-3 py-1 text-xs text-ink-muted hover:bg-paper-elevated"
          >
            Close
          </button>
        )}
      </div>
    </div>
  );

  const body = (
    <div className="overflow-y-auto p-4 space-y-4">
      <CatalogMetadataPanel ex={editing} />
      <ImageUploadSection
        editing={editing}
        imageUploading={imageUploading}
        onImageChange={(f) => void handleImageChange(f)}
      />
      <ExerciseFormFields values={form} showStatus showKeyPoints onChange={setForm} />
      {saveError && <p className="text-sm text-red-600">{saveError}</p>}
      {deleteStep === 1 && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          Click Delete again, then type the slug to confirm permanent removal.
        </p>
      )}
    </div>
  );

  const footer = (
    <div className="flex shrink-0 flex-wrap gap-2 border-t border-border px-4 py-3">
      <button
        type="button"
        disabled={saving}
        onClick={() => void handleSave()}
        className="rounded-lg bg-accent px-5 py-2 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-50"
      >
        {saving ? "Saving…" : "Save changes"}
      </button>
      <button
        type="button"
        onClick={() => void handleDuplicate()}
        className="rounded-lg border border-border px-5 py-2 text-sm text-ink-muted hover:bg-paper-elevated"
      >
        Duplicate
      </button>
      {editing.status === "archived" ? (
        <button
          type="button"
          onClick={() => void handleRestore()}
          className="rounded-lg border border-green-200 bg-green-50 px-5 py-2 text-sm font-medium text-green-800 hover:bg-green-100"
        >
          Restore
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void handleArchive()}
          className="rounded-lg border border-border px-5 py-2 text-sm text-ink-muted hover:bg-paper-elevated"
        >
          Archive
        </button>
      )}
      <button
        type="button"
        onClick={() => void handleDelete()}
        className={`rounded-lg border px-5 py-2 text-sm ${
          deleteStep === 1
            ? "border-red-300 bg-red-50 text-red-700 hover:bg-red-100"
            : "border-border text-ink-muted hover:bg-paper-elevated"
        }`}
      >
        {deleteStep === 1 ? "Confirm delete" : "Delete permanently"}
      </button>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-border px-5 py-2 text-sm text-ink-muted hover:bg-paper-elevated"
        >
          Cancel
        </button>
      )}
    </div>
  );

  if (layout === "page") {
    return (
      <div className="overflow-hidden rounded-xl border border-border bg-paper shadow-sm">
        {header}
        {body}
        {footer}
      </div>
    );
  }

  return (
    <>
      {header}
      {body}
      {footer}
    </>
  );
}

type CreatePanelProps = {
  onCreated: (ex: CatalogExerciseJson) => void;
  onClose: () => void;
};

export function CatalogExerciseCreatePanel({ onCreated, onClose }: CreatePanelProps) {
  const router = useRouter();
  const [form, setForm] = useState(emptyCreateForm);
  const [slugOverride, setSlugOverride] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  async function handleCreate() {
    setSaving(true);
    setSaveError(null);
    try {
      const res = await fetchAdminApi("/api/admin/catalog", {
        method: "POST",
        json: {
          ...form,
          slug: slugOverride.trim() || undefined,
          instructions: form.instructions.filter((s) => s.trim()),
          keyPoints: (form.keyPoints ?? []).filter((s) => s.trim()),
        },
      });
      const json = (await res.json()) as {
        exercise?: CatalogExerciseJson;
        error?: string;
      };
      if (!res.ok) {
        if (res.status === 409) {
          throw new Error(json.error ?? "Slug already exists — choose a different slug.");
        }
        throw new Error(json.error ?? `HTTP ${res.status}`);
      }
      if (json.exercise) {
        onCreated(json.exercise);
        router.push(`/admin/catalog/${encodeURIComponent(json.exercise.id)}`);
      }
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "Create failed.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="flex shrink-0 items-center justify-between border-b border-border px-4 py-3">
        <p className="font-serif font-semibold text-sm text-ink">New catalog exercise</p>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full border border-border px-3 py-1 text-xs text-ink-muted hover:bg-paper-elevated"
        >
          Close
        </button>
      </div>
      <div className="overflow-y-auto p-4 space-y-4">
        <div>
          <label className="block text-xs font-medium text-ink mb-1">Slug (optional)</label>
          <input
            type="text"
            value={slugOverride}
            onChange={(e) => setSlugOverride(e.target.value)}
            placeholder="Auto-generated from name if empty"
            className="w-full rounded border border-border px-3 py-2 text-sm font-mono bg-white"
          />
        </div>
        <ExerciseFormFields values={form} showStatus showKeyPoints onChange={setForm} />
        {saveError && <p className="text-sm text-red-600">{saveError}</p>}
      </div>
      <div className="flex shrink-0 flex-wrap gap-2 border-t border-border px-4 py-3">
        <button
          type="button"
          disabled={saving || !form.name.trim()}
          onClick={() => void handleCreate()}
          className="rounded-lg bg-accent px-5 py-2 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-50"
        >
          {saving ? "Creating…" : "Create exercise"}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-border px-5 py-2 text-sm text-ink-muted hover:bg-paper-elevated"
        >
          Cancel
        </button>
      </div>
    </>
  );
}

