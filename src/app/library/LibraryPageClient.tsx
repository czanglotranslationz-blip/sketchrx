"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ExerciseEditor } from "@/components/ExerciseEditor";
import { ExercisePreviewModal } from "@/components/ExercisePreviewModal";
import { SavedExerciseCard } from "@/components/SavedExerciseCard";
import {
  type ExerciseDisplayStatus,
  exerciseMatchesTagFilter,
  getExerciseDisplayStatus,
} from "@/lib/exerciseDisplayStatus";
import { useAuth } from "@/lib/auth";
import { getAllExercises, getClinicSettings } from "@/lib/firestore";
import { generateExercisePdf } from "@/lib/pdf";
import type { BodyArea, Equipment, Exercise } from "@/types/exercise";
import { BODY_AREAS, CLINICAL_TAGS, EQUIPMENT_OPTIONS } from "@/types/exercise";
import type { ClinicSettings } from "@/types/user";
import { DEFAULT_DISCLAIMER } from "@/types/user";

type OwnerFilter = "all" | "mine";
type StatusFilter = "all" | ExerciseDisplayStatus;

const SELECT_CLASS =
  "w-full rounded-md border border-border px-3 py-2 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-ring bg-white min-h-[44px]";

export function LibraryPageClient() {
  const { user, firebaseConfigured } = useAuth();
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filter state
  const [search, setSearch] = useState("");
  const [filterArea, setFilterArea] = useState<BodyArea | "">("");
  const [filterEquipment, setFilterEquipment] = useState<Equipment | "">("");
  const [filterStatus, setFilterStatus] = useState<StatusFilter>("all");
  const [filterTag, setFilterTag] = useState("all");
  const [ownerFilter, setOwnerFilter] = useState<OwnerFilter>("all");

  // Modal state — two separate modals, never stacked
  const [previewExercise, setPreviewExercise] = useState<Exercise | null>(null);
  const [editExercise, setEditExercise] = useState<Exercise | null>(null);

  const [exportingId, setExportingId] = useState<string | null>(null);
  const [clinicSettings, setClinicSettings] = useState<ClinicSettings>({
    userId: "",
    clinicName: "",
    clinicianName: "",
    defaultDisclaimer: DEFAULT_DISCLAIMER,
    tier: "free",
  });

  useEffect(() => {
    if (!firebaseConfigured || !user) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);

    Promise.all([getAllExercises(user.uid), getClinicSettings(user.uid)])
      .then(([exs, settings]) => {
        if (cancelled) return;
        setExercises(exs);
        setClinicSettings(settings);
      })
      .catch((e) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Could not load exercises.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [firebaseConfigured, user]);

  // ── Filtering ───────────────────────────────────────────────────────────────
  const filtered = exercises.filter((ex) => {
    if (ex.status === "archived") return false;
    if (search && !ex.name.toLowerCase().includes(search.toLowerCase())) return false;
    if (filterArea && ex.bodyArea !== filterArea) return false;
    if (filterEquipment && ex.equipment !== filterEquipment) return false;
    if (filterStatus !== "all" && getExerciseDisplayStatus(ex) !== filterStatus) return false;
    if (!exerciseMatchesTagFilter(ex, filterTag)) return false;
    if (ownerFilter === "mine" && ex.createdBy !== user?.uid) return false;
    return true;
  });

  const hasActiveFilters =
    !!search || !!filterArea || !!filterEquipment || filterStatus !== "all" || filterTag !== "all";

  function clearFilters() {
    setSearch("");
    setFilterArea("");
    setFilterEquipment("");
    setFilterStatus("all");
    setFilterTag("all");
  }

  // ── PDF export ──────────────────────────────────────────────────────────────
  async function handlePdf(ex: Exercise) {
    setExportingId(ex.id);
    try {
      await generateExercisePdf(ex, clinicSettings);
    } catch (e) {
      alert(e instanceof Error ? e.message : "PDF failed.");
    } finally {
      setExportingId(null);
    }
  }

  // ── Exercise updates ────────────────────────────────────────────────────────
  function handleExerciseUpdated(updated: Exercise) {
    setExercises((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
    // Keep preview in sync if it is the same exercise.
    if (previewExercise?.id === updated.id) setPreviewExercise(updated);
    if (editExercise?.id === updated.id) setEditExercise(updated);
  }

  function openPreview(ex: Exercise) {
    setEditExercise(null); // never stack
    setPreviewExercise(ex);
  }

  function openEdit(ex: Exercise) {
    setPreviewExercise(null); // never stack
    setEditExercise(ex);
  }

  // ── Unauthenticated ─────────────────────────────────────────────────────────
  if (!firebaseConfigured || !user) {
    return (
      <div className="mx-auto max-w-2xl">
        <h1 className="font-serif text-2xl font-semibold leading-snug text-ink">Library</h1>
        <p className="mt-3 text-sm text-ink-muted">Sign in to view your saved exercises.</p>
      </div>
    );
  }

  const exerciseCount = filtered.length;
  const totalCount = exercises.filter((e) => e.status !== "archived").length;

  return (
    <div className="mx-auto max-w-6xl">
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <p className="font-mono text-xs uppercase tracking-widest text-ink-muted">
        Library · Your exercises
      </p>
      <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h1 className="font-serif text-2xl font-semibold leading-snug text-ink">Library</h1>
        {!loading && (
          <span className="text-sm text-ink-muted">
            {hasActiveFilters
              ? `${exerciseCount} of ${totalCount} exercise${totalCount !== 1 ? "s" : ""}`
              : `${totalCount} exercise${totalCount !== 1 ? "s" : ""}`}
          </span>
        )}
      </div>
      <p className="mt-1.5 text-sm text-ink-muted">
        Shared exercise archive. Tap an exercise image to preview, review, or approve it.
        Only approved exercises can be added to programs.
      </p>

      {/* ── Owner tabs ─────────────────────────────────────────────────────── */}
      <div className="mt-5 flex gap-1 rounded-lg border border-border bg-paper p-1 w-fit">
        {(["all", "mine"] as OwnerFilter[]).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setOwnerFilter(f)}
            className={`rounded-md px-4 text-sm font-medium transition min-h-11 flex items-center ${
              ownerFilter === f
                ? "bg-accent text-white"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            {f === "all" ? "All exercises" : "My exercises"}
          </button>
        ))}
      </div>

      {/* ── Filter bar ─────────────────────────────────────────────────────── */}
      <div className="mt-4 space-y-2">
        {/* Search — always full width */}
        <div>
          <label htmlFor="lib-search" className="sr-only">Search exercises</label>
          <input
            id="lib-search"
            type="search"
            placeholder="Search exercises…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-md border border-border px-3 py-2 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-ring bg-white min-h-[44px]"
          />
        </div>

        {/* Filter selects — 2-col grid on mobile, inline on md+ */}
        <div className="grid grid-cols-2 gap-2 md:flex md:flex-wrap md:gap-2">
          <div>
            <label htmlFor="lib-area" className="sr-only">Body area</label>
            <select
              id="lib-area"
              value={filterArea}
              onChange={(e) => setFilterArea(e.target.value as BodyArea | "")}
              className={SELECT_CLASS}
            >
              <option value="">All body areas</option>
              {BODY_AREAS.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
          </div>

          <div>
            <label htmlFor="lib-equip" className="sr-only">Equipment</label>
            <select
              id="lib-equip"
              value={filterEquipment}
              onChange={(e) => setFilterEquipment(e.target.value as Equipment | "")}
              className={SELECT_CLASS}
            >
              <option value="">All equipment</option>
              {EQUIPMENT_OPTIONS.map((eq) => <option key={eq} value={eq}>{eq}</option>)}
            </select>
          </div>

          <div>
            <label htmlFor="lib-status" className="sr-only">Status</label>
            <select
              id="lib-status"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as StatusFilter)}
              className={SELECT_CLASS}
            >
              <option value="all">All statuses</option>
              <option value="approved">Approved</option>
              <option value="draft">Draft</option>
              <option value="needs_review">Needs review</option>
            </select>
          </div>

          <div>
            <label htmlFor="lib-tag" className="sr-only">Tag / folder</label>
            <select
              id="lib-tag"
              value={filterTag}
              onChange={(e) => setFilterTag(e.target.value)}
              className={SELECT_CLASS}
            >
              <option value="all">All tags</option>
              {CLINICAL_TAGS.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
        </div>

        {/* Clear filters */}
        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="text-xs font-medium text-accent hover:underline transition"
          >
            Clear filters
          </button>
        )}
      </div>

      {error && (
        <p className="mt-4 rounded-md border border-border px-3 py-2 text-sm text-ink" role="alert">
          {error}
        </p>
      )}

      {/* ── Content ────────────────────────────────────────────────────────── */}
      {loading ? (
        <p className="mt-8 text-sm text-ink-muted">Loading…</p>
      ) : filtered.length === 0 ? (
        <EmptyState
          isEmpty={exercises.filter((e) => e.status !== "archived").length === 0}
          isMineEmpty={ownerFilter === "mine"}
          hasFilters={hasActiveFilters}
          onClearFilters={clearFilters}
        />
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 xl:grid-cols-3">
          {filtered.map((ex) => (
            <SavedExerciseCard
              key={ex.id}
              exercise={ex}
              onOpenPreview={() => openPreview(ex)}
              onExportPdf={() => void handlePdf(ex)}
              exporting={exportingId === ex.id}
            />
          ))}
        </div>
      )}

      {/* ── Preview modal ───────────────────────────────────────────────────── */}
      {previewExercise && (
        <ExercisePreviewModal
          exercise={previewExercise}
          open={!!previewExercise}
          onClose={() => setPreviewExercise(null)}
          userId={user.uid}
          onEdit={() => openEdit(previewExercise)}
          onExportPdf={() => void handlePdf(previewExercise)}
          exporting={exportingId === previewExercise.id}
          onUpdated={handleExerciseUpdated}
        />
      )}

      {/* ── Edit modal ─────────────────────────────────────────────────────── */}
      {editExercise && (
        <div
          className="fixed inset-0 z-40 bg-black/30 sm:flex sm:items-center sm:justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="Edit exercise"
          onMouseDown={() => setEditExercise(null)}
        >
          <div
            className="relative flex h-full w-full flex-col overflow-hidden bg-paper sm:h-auto sm:max-h-[90vh] sm:max-w-2xl sm:rounded-2xl sm:border sm:border-border sm:shadow-xl"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 flex shrink-0 items-center justify-between border-b border-border bg-paper px-4 py-3">
              <p className="font-serif font-semibold text-sm text-ink">Edit exercise</p>
              <button
                type="button"
                onClick={() => setEditExercise(null)}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-border bg-white text-ink-muted shadow-sm transition hover:bg-paper-elevated hover:text-ink focus:outline-none focus:ring-2 focus:ring-accent/40"
                aria-label="Close editor"
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
                  <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round"/>
                </svg>
              </button>
            </div>
            <div className="overflow-y-auto p-4">
              <ExerciseEditor
                exercise={editExercise}
                userId={user.uid}
                onUpdated={handleExerciseUpdated}
                onExportPdf={() => void handlePdf(editExercise)}
                exporting={exportingId === editExercise.id}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Empty state ────────────────────────────────────────────────────────────────

function EmptyState({
  isEmpty,
  isMineEmpty,
  hasFilters,
  onClearFilters,
}: {
  isEmpty: boolean;
  isMineEmpty: boolean;
  hasFilters: boolean;
  onClearFilters: () => void;
}) {
  return (
    <div className="mt-12 flex flex-col items-center gap-4 text-center">
      {/* Stickman placeholder */}
      <svg width="56" height="56" viewBox="0 0 48 48" fill="none" aria-hidden className="opacity-15">
        <circle cx="24" cy="9" r="5" stroke="currentColor" strokeWidth="1.5" />
        <line x1="24" y1="14" x2="24" y2="30" stroke="currentColor" strokeWidth="1.5" />
        <line x1="24" y1="20" x2="14" y2="28" stroke="currentColor" strokeWidth="1.5" />
        <line x1="24" y1="20" x2="34" y2="28" stroke="currentColor" strokeWidth="1.5" />
        <line x1="24" y1="30" x2="17" y2="43" stroke="currentColor" strokeWidth="1.5" />
        <line x1="24" y1="30" x2="31" y2="43" stroke="currentColor" strokeWidth="1.5" />
      </svg>

      {isEmpty ? (
        <>
          <p className="font-serif text-lg font-medium text-ink">Your library is empty.</p>
          <p className="max-w-sm text-sm text-ink-muted">
            Create your first sketch to start building a reusable exercise library.
          </p>
          <Link
            href="/create"
            className="mt-1 rounded-md bg-accent px-5 py-2.5 text-sm font-medium text-white hover:bg-accent-hover transition"
          >
            Create exercise
          </Link>
        </>
      ) : isMineEmpty && !hasFilters ? (
        <>
          <p className="font-serif text-lg font-medium text-ink">No exercises yet.</p>
          <p className="text-sm text-ink-muted">You haven't created any exercises yet.</p>
          <Link
            href="/create"
            className="mt-1 rounded-md bg-accent px-5 py-2.5 text-sm font-medium text-white hover:bg-accent-hover transition"
          >
            Create exercise
          </Link>
        </>
      ) : (
        <>
          <p className="font-serif text-lg font-medium text-ink">No exercises match these filters.</p>
          <button
            type="button"
            onClick={onClearFilters}
            className="mt-1 rounded-md border border-border px-5 py-2.5 text-sm font-medium text-ink hover:bg-paper-elevated transition"
          >
            Clear filters
          </button>
        </>
      )}
    </div>
  );
}
