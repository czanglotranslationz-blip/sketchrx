"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import { fetchAdminApi } from "@/lib/adminClient";
import type { CatalogExerciseJson } from "@/lib/admin/catalogAdmin";
import { CatalogExerciseEditPanel } from "./CatalogExercisePanel";

type Props = {
  slug: string;
};

export function CatalogExercisePageClient({ slug }: Props) {
  const router = useRouter();
  const [exercise, setExercise] = useState<CatalogExerciseJson | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchAdminApi(`/api/admin/catalog/${encodeURIComponent(slug)}`);
        const json = (await res.json()) as {
          exercise?: CatalogExerciseJson;
          error?: string;
        };
        if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
        if (!cancelled) setExercise(json.exercise ?? null);
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Failed to load exercise.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  return (
    <AdminShell
      title={exercise?.name ?? slug}
      description="Edit a single shared catalog exercise."
    >
      {loading && (
        <p className="py-8 text-sm text-ink-muted">Loading exercise…</p>
      )}
      {error && (
        <p className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {!loading && !error && exercise && (
        <CatalogExerciseEditPanel
          exercise={exercise}
          layout="page"
          onUpdated={setExercise}
          onDeleted={() => router.push("/admin/catalog")}
        />
      )}
    </AdminShell>
  );
}
