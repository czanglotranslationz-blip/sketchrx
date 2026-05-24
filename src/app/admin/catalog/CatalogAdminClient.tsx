"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import { ExerciseStatusBadge } from "@/components/ExerciseStatusBadge";
import { fetchAdminApi } from "@/lib/adminClient";
import type { CatalogExerciseJson } from "@/lib/admin/catalogAdmin";
import { getExerciseDisplayStatus } from "@/lib/exerciseDisplayStatus";
import {
  BODY_AREAS,
  CLINICAL_TAGS,
  EQUIPMENT_OPTIONS,
  type BodyArea,
  type Equipment,
  type Exercise,
  type ExerciseStatus,
} from "@/types/exercise";
import {
  CatalogExerciseCreatePanel,
  CatalogExerciseEditPanel,
} from "./CatalogExercisePanel";

export function CatalogAdminClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [items, setItems] = useState<CatalogExerciseJson[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState<ExerciseStatus | "">("");
  const [bodyAreaFilter, setBodyAreaFilter] = useState<BodyArea | "">("");
  const [equipmentFilter, setEquipmentFilter] = useState<Equipment | "">("");
  const [tagFilter, setTagFilter] = useState("");
  const [hideArchived, setHideArchived] = useState(true);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [totalInCatalog, setTotalInCatalog] = useState<number | null>(null);
  const [matchCount, setMatchCount] = useState<number | null>(null);

  const [editing, setEditing] = useState<CatalogExerciseJson | null>(null);
  const [creating, setCreating] = useState(false);
  const [deepLinkHandled, setDeepLinkHandled] = useState(false);

  const loadList = useCallback(async (cursor?: string) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (statusFilter) params.set("status", statusFilter);
      if (bodyAreaFilter) params.set("bodyArea", bodyAreaFilter);
      if (equipmentFilter) params.set("equipment", equipmentFilter);
      if (tagFilter.trim()) params.set("tag", tagFilter.trim());
      if (!hideArchived && !statusFilter) params.set("excludeArchived", "false");
      if (cursor) params.set("cursor", cursor);
      params.set("limit", "40");

      const res = await fetchAdminApi(`/api/admin/catalog/list?${params.toString()}`);
      const json = (await res.json()) as {
        items?: CatalogExerciseJson[];
        nextCursor?: string | null;
        totalInCatalog?: number;
        matchCount?: number;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);

      setItems(cursor ? (prev) => [...prev, ...(json.items ?? [])] : (json.items ?? []));
      setNextCursor(json.nextCursor ?? null);
      setTotalInCatalog(json.totalInCatalog ?? null);
      setMatchCount(json.matchCount ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load catalog.");
    } finally {
      setLoading(false);
    }
  }, [q, statusFilter, bodyAreaFilter, equipmentFilter, tagFilter, hideArchived]);

  useEffect(() => {
    if (statusFilter === "archived") setHideArchived(false);
  }, [statusFilter]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadList();
    }, 300);
    return () => clearTimeout(t);
  }, [loadList]);

  const openEdit = useCallback((ex: CatalogExerciseJson) => {
    setEditing(ex);
    setCreating(false);
  }, []);

  useEffect(() => {
    if (deepLinkHandled) return;
    const slug = searchParams.get("slug")?.trim();
    if (!slug) {
      setDeepLinkHandled(true);
      return;
    }

    router.replace(`/admin/catalog/${encodeURIComponent(slug)}`);
    setDeepLinkHandled(true);
  }, [searchParams, deepLinkHandled, router]);

  function closeEdit() {
    setEditing(null);
  }

  function closeCreate() {
    setCreating(false);
  }

  function handleUpdated(ex: CatalogExerciseJson) {
    setItems((prev) => prev.map((e) => (e.id === ex.id ? ex : e)));
    setEditing(ex);
  }

  function handleArchived(ex: CatalogExerciseJson) {
    if (hideArchived) {
      setItems((prev) => prev.filter((e) => e.id !== ex.id));
    } else {
      setItems((prev) => prev.map((e) => (e.id === ex.id ? ex : e)));
    }
  }

  function handleDeleted() {
    if (editing) {
      setItems((prev) => prev.filter((e) => e.id !== editing.id));
    }
    closeEdit();
  }

  function handleCreated(ex: CatalogExerciseJson) {
    setItems((prev) => [ex, ...prev]);
    closeCreate();
  }

  async function handleQuickArchive(ex: CatalogExerciseJson) {
    if (!confirm(`Archive "${ex.name}"?`)) return;
    try {
      const res = await fetchAdminApi(
        `/api/admin/catalog/${encodeURIComponent(ex.id)}/archive`,
        { method: "POST", json: {} },
      );
      const json = (await res.json()) as { exercise?: CatalogExerciseJson; error?: string };
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      if (json.exercise) {
        if (hideArchived) {
          setItems((prev) => prev.filter((e) => e.id !== ex.id));
        } else {
          setItems((prev) => prev.map((e) => (e.id === json.exercise!.id ? json.exercise! : e)));
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Archive failed.");
    }
  }

  async function handleQuickRestore(ex: CatalogExerciseJson) {
    try {
      const res = await fetchAdminApi(
        `/api/admin/catalog/${encodeURIComponent(ex.id)}/restore`,
        { method: "POST", json: {} },
      );
      const json = (await res.json()) as { exercise?: CatalogExerciseJson; error?: string };
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      if (json.exercise) {
        setItems((prev) => prev.map((e) => (e.id === json.exercise!.id ? json.exercise! : e)));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Restore failed.");
    }
  }

  return (
    <AdminShell
      title="Shared catalog"
      description="Search and edit exercises in the shared library (sharedExercises). Changes use the Admin API."
    >
      <div className="space-y-4">
        <div className="flex flex-wrap gap-3 items-center">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by name or slug…"
            className="min-w-[200px] flex-1 rounded-lg border border-border px-3 py-2 text-sm"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as ExerciseStatus | "")}
            className="rounded-lg border border-border px-3 py-2 text-sm bg-white"
          >
            <option value="">Active (excl. archived)</option>
            <option value="approved">Approved</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived only</option>
          </select>
          <select
            value={bodyAreaFilter}
            onChange={(e) => setBodyAreaFilter(e.target.value as BodyArea | "")}
            className="rounded-lg border border-border px-3 py-2 text-sm bg-white"
          >
            <option value="">All body areas</option>
            {BODY_AREAS.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
          <select
            value={equipmentFilter}
            onChange={(e) => setEquipmentFilter(e.target.value as Equipment | "")}
            className="rounded-lg border border-border px-3 py-2 text-sm bg-white"
          >
            <option value="">All equipment</option>
            {EQUIPMENT_OPTIONS.map((e) => (
              <option key={e} value={e}>
                {e}
              </option>
            ))}
          </select>
          <select
            value={tagFilter}
            onChange={(e) => setTagFilter(e.target.value)}
            className="rounded-lg border border-border px-3 py-2 text-sm bg-white"
          >
            <option value="">All tags</option>
            {CLINICAL_TAGS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-2 text-sm text-ink-muted cursor-pointer">
            <input
              type="checkbox"
              checked={hideArchived}
              disabled={statusFilter === "archived"}
              onChange={(e) => setHideArchived(e.target.checked)}
              className="h-4 w-4 rounded border-border accent-accent"
            />
            Hide archived
          </label>
          <button
            type="button"
            onClick={() => {
              setCreating(true);
              setEditing(null);
            }}
            className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover"
          >
            New exercise
          </button>
        </div>

        {(totalInCatalog !== null || matchCount !== null) && (
          <p className="text-xs text-ink-muted">
            {matchCount !== null && (
              <span className="mr-3">
                <span className="font-medium text-ink">{matchCount}</span> matching
              </span>
            )}
            {totalInCatalog !== null && (
              <span>
                <span className="font-medium text-ink">{totalInCatalog}</span> total in catalog
              </span>
            )}
          </p>
        )}

        {error && (
          <p className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-paper-elevated text-left">
                <th className="px-3 py-2 font-medium text-ink-muted">Exercise</th>
                <th className="px-3 py-2 font-medium text-ink-muted hidden sm:table-cell">Area</th>
                <th className="px-3 py-2 font-medium text-ink-muted">Status</th>
                <th className="px-3 py-2 font-medium text-ink-muted text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-white">
              {loading && items.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-3 py-8 text-center text-ink-muted">
                    Loading…
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-3 py-8 text-center text-ink-muted">
                    No exercises match your filters.
                  </td>
                </tr>
              ) : (
                items.map((ex) => (
                  <tr key={ex.id} className="hover:bg-paper/50">
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-3">
                        {ex.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={ex.imageUrl}
                            alt=""
                            className="h-10 w-10 rounded object-cover border border-border"
                          />
                        ) : (
                          <div className="h-10 w-10 rounded bg-paper-elevated border border-border" />
                        )}
                        <div>
                          <Link
                            href={`/admin/catalog/${encodeURIComponent(ex.id)}`}
                            className="font-medium text-ink hover:text-accent hover:underline"
                          >
                            {ex.name}
                          </Link>
                          <p className="text-xs text-ink-muted font-mono">{ex.id}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2 text-ink-muted hidden sm:table-cell">{ex.bodyArea}</td>
                    <td className="px-3 py-2">
                      <ExerciseStatusBadge
                        status={getExerciseDisplayStatus(ex as unknown as Exercise)}
                      />
                    </td>
                    <td className="px-3 py-2 text-right whitespace-nowrap">
                      <Link
                        href={`/admin/catalog/${encodeURIComponent(ex.id)}`}
                        className="text-xs font-medium text-accent hover:underline mr-3"
                      >
                        Open
                      </Link>
                      <button
                        type="button"
                        onClick={() => openEdit(ex)}
                        className="text-xs font-medium text-accent hover:underline mr-3"
                      >
                        Edit
                      </button>
                      {ex.status === "archived" ? (
                        <button
                          type="button"
                          onClick={() => void handleQuickRestore(ex)}
                          className="text-xs font-medium text-green-700 hover:underline"
                        >
                          Restore
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleQuickArchive(ex)}
                          className="text-xs font-medium text-ink-muted hover:text-red-600"
                        >
                          Archive
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {nextCursor && (
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadList(nextCursor)}
            className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-ink-muted hover:bg-paper disabled:opacity-50"
          >
            {loading ? "Loading…" : "Load more"}
          </button>
        )}

        <p className="text-xs text-ink-muted">
          Bookmarkable URL:{" "}
          <code className="font-mono bg-paper-elevated px-1 rounded">
            /admin/catalog/your-exercise-slug
          </code>
        </p>
      </div>

      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/30 p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Edit catalog exercise"
          onMouseDown={closeEdit}
        >
          <div
            className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl border border-border bg-paper shadow-xl"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <CatalogExerciseEditPanel
              exercise={editing}
              onUpdated={handleUpdated}
              onArchived={handleArchived}
              onDeleted={handleDeleted}
              onClose={closeEdit}
            />
          </div>
        </div>
      )}

      {creating && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/30 p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Create catalog exercise"
          onMouseDown={closeCreate}
        >
          <div
            className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl border border-border bg-paper shadow-xl"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <CatalogExerciseCreatePanel onCreated={handleCreated} onClose={closeCreate} />
          </div>
        </div>
      )}
    </AdminShell>
  );
}
