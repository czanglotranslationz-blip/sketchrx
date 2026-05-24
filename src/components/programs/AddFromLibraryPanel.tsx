"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import type { Exercise } from "@/types/exercise";

type Props = {
  exercises: Exercise[];
  existingIds: Set<string>;
  saving: boolean;
  onAdd: (exercise: Exercise) => Promise<void>;
};

export function AddFromLibraryPanel({ exercises, existingIds, saving, onAdd }: Props) {
  const [search, setSearch] = useState("");
  const [bodyFilter, setBodyFilter] = useState<string | null>(null);

  const approvedExercises = useMemo(
    () => exercises.filter((e) => e.status === "approved" || e.approved),
    [exercises],
  );

  const bodyAreas = useMemo(() => {
    const areas = new Set(approvedExercises.map((e) => e.bodyArea).filter(Boolean));
    return [...areas].sort();
  }, [approvedExercises]);

  const filtered = useMemo(
    () =>
      approvedExercises.filter(
        (e) =>
          !existingIds.has(e.id) &&
          (!bodyFilter || e.bodyArea === bodyFilter) &&
          (!search || e.name.toLowerCase().includes(search.toLowerCase())),
      ),
    [approvedExercises, existingIds, bodyFilter, search],
  );

  return (
    <div className="rounded-xl border border-border bg-paper-elevated p-5 shadow-sm space-y-4">
      <div>
        <h2 className="text-sm font-medium text-ink">Add from library</h2>
        <p className="text-xs text-ink-muted mt-0.5">
          Only approved exercises are shown.{" "}
          <Link href="/library" className="text-accent hover:underline">
            Go to Library
          </Link>{" "}
          to approve drafts.
        </p>
      </div>

      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search approved exercises…"
        className="w-full rounded-md border border-border bg-white px-3 py-2 text-sm outline-none focus:border-accent focus:ring-1 focus:ring-accent"
      />

      {bodyAreas.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setBodyFilter(null)}
            className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
              bodyFilter === null
                ? "bg-accent text-white border-accent"
                : "border-border text-ink-muted hover:text-ink hover:bg-paper-elevated"
            }`}
          >
            All
          </button>
          {bodyAreas.map((area) => (
            <button
              key={area}
              type="button"
              onClick={() => setBodyFilter(bodyFilter === area ? null : area)}
              className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                bodyFilter === area
                  ? "bg-accent text-white border-accent"
                  : "border-border text-ink-muted hover:text-ink hover:bg-paper-elevated"
              }`}
            >
              {area}
            </button>
          ))}
        </div>
      )}

      {approvedExercises.length === 0 ? (
        <p className="text-sm text-ink-muted">
          No approved exercises in your library yet. Approve exercises in the{" "}
          <Link href="/library" className="text-accent hover:underline">
            Library
          </Link>
          .
        </p>
      ) : filtered.length === 0 ? (
        <p className="text-sm text-ink-muted">
          {search || bodyFilter ? "No matching exercises." : "All exercises already added."}
        </p>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {filtered.map((exercise) => (
            <button
              key={exercise.id}
              type="button"
              disabled={saving}
              onClick={() => void onAdd(exercise)}
              className="flex items-center gap-3 rounded-lg border border-border bg-paper p-3 text-left hover:border-accent hover:bg-accent/5 disabled:opacity-50 transition group"
            >
              {exercise.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={exercise.imageUrl}
                  alt=""
                  className="h-12 w-12 rounded object-contain bg-white flex-shrink-0 border border-border/60"
                />
              ) : (
                <div className="h-12 w-12 rounded border border-dashed border-border bg-paper flex-shrink-0" />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-ink truncate group-hover:text-accent transition-colors">
                  {exercise.name}
                </p>
                <p className="text-xs text-ink-muted">{exercise.bodyArea}</p>
              </div>
              <span className="text-xs font-medium text-accent opacity-0 group-hover:opacity-100 transition shrink-0">
                + Add
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
