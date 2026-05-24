"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { useAuth } from "@/lib/auth";
import {
  getAllExercises,
  getClinicSettings,
  getMonthlyUsage,
  incrementMonthlyPdfExportCount,
  listDashboardActivity,
  listPrograms,
  listRecentGenerationAttempts,
  logDashboardActivity,
  type DashboardActivity,
} from "@/lib/firestore";
import { generateExercisePdf } from "@/lib/pdf";
import type { Exercise } from "@/types/exercise";
import type { ExerciseProgram } from "@/types/program";
import type { ClinicSettings } from "@/types/user";
import { DEFAULT_DISCLAIMER } from "@/types/user";
import { ExerciseEditor } from "@/components/ExerciseEditor";
import { DashboardPanel } from "./DashboardPanel";
import { StatCard } from "./StatCard";
import { QuickActions } from "./QuickActions";
import { RecentExerciseCard } from "./RecentExerciseCard";
import { RecentProgramsList } from "./RecentProgramsList";
import { ContinueEditingCard } from "./ContinueEditingCard";
import { ActivityList } from "./ActivityList";
import { DashboardEmptyState } from "./DashboardEmptyState";
import { DashboardDecorations } from "./DashboardDecorations";
import { DashboardExamples } from "./DashboardExamples";

const defaultSettings: ClinicSettings = {
  userId: "",
  clinicName: "",
  clinicianName: "",
  defaultDisclaimer: DEFAULT_DISCLAIMER,
  tier: "free",
};

export function DashboardPageClient() {
  const { user, firebaseConfigured } = useAuth();

  const [allExercises, setAllExercises] = useState<Exercise[]>([]);
  const [programs, setPrograms] = useState<ExerciseProgram[]>([]);
  const [monthlyUsage, setMonthlyUsage] = useState({
    generationCount: 0,
    pdfExportCount: 0,
    monthKey: "",
  });
  const [activity, setActivity] = useState<DashboardActivity[]>([]);
  const [clinicSettings, setClinicSettings] = useState<ClinicSettings>(defaultSettings);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Exercise | null>(null);
  const [exportingId, setExportingId] = useState<string | null>(null);

  useEffect(() => {
    if (!firebaseConfigured || !user) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);

    Promise.all([
      getAllExercises(user.uid),
      listPrograms(user.uid),
      getMonthlyUsage(user.uid),
      listDashboardActivity(user.uid, 5),
      listRecentGenerationAttempts(user.uid, 5),
      getClinicSettings(user.uid),
    ])
      .then(([exs, progs, usage, actItems, genItems, settings]) => {
        if (cancelled) return;
        setAllExercises(exs);
        setPrograms(progs);
        setMonthlyUsage(usage);
        const merged = [...actItems, ...genItems]
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
          .slice(0, 5);
        setActivity(merged);
        setClinicSettings(settings);
      })
      .catch(() => {
        // Fail silently — panels show empty states individually
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [firebaseConfigured, user]);

  const myExercises = useMemo(
    () =>
      allExercises.filter(
        (ex) => ex.createdBy === user?.uid && ex.status !== "archived",
      ),
    [allExercises, user],
  );

  const recentExercises = useMemo(
    () =>
      [...myExercises]
        .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
        .slice(0, 8),
    [myExercises],
  );

  const activePrograms = useMemo(
    () => programs.filter((p) => p.status !== "archived"),
    [programs],
  );

  type ResumeTarget =
    | { type: "program"; program: ExerciseProgram }
    | { type: "exercise"; exercise: Exercise }
    | null;

  const continueTarget = useMemo((): ResumeTarget => {
    const latestProgram = activePrograms[0] ?? null;
    const latestExercise = recentExercises[0] ?? null;
    if (!latestProgram && !latestExercise) return null;
    if (!latestProgram && latestExercise) return { type: "exercise", exercise: latestExercise };
    if (latestProgram && !latestExercise) return { type: "program", program: latestProgram };
    return latestProgram!.updatedAt > latestExercise!.updatedAt
      ? { type: "program", program: latestProgram! }
      : { type: "exercise", exercise: latestExercise! };
  }, [activePrograms, recentExercises]);

  async function handleExercisePdf(ex: Exercise) {
    setExportingId(ex.id);
    try {
      await generateExercisePdf(ex, clinicSettings);
      if (user) {
        await Promise.all([
          incrementMonthlyPdfExportCount(user.uid),
          logDashboardActivity(user.uid, {
            kind: "exercise_exported",
            label: ex.name,
          }),
        ]);
        setMonthlyUsage((prev) => ({
          ...prev,
          pdfExportCount: prev.pdfExportCount + 1,
        }));
      }
    } catch (e) {
      alert(e instanceof Error ? e.message : "PDF export failed.");
    } finally {
      setExportingId(null);
    }
  }

  function handleExerciseUpdated(updated: Exercise) {
    setAllExercises((prev) => prev.map((ex) => (ex.id === updated.id ? updated : ex)));
    setSelected(updated);
  }

  if (!firebaseConfigured) {
    return (
      <div className="mx-auto max-w-2xl">
        <h1 className="font-serif text-3xl font-semibold text-ink">Dashboard</h1>
        <p className="mt-3 text-sm text-ink-muted">
          Firebase is not configured. Check your environment variables.
        </p>
      </div>
    );
  }

  return (
    <div className="relative mx-auto w-full max-w-6xl">
      <div className="space-y-6">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          <p className="font-mono text-xs uppercase tracking-widest text-ink-muted">Workspace</p>
          <h1 className="mt-0.5 font-serif text-2xl sm:text-3xl font-semibold leading-snug tracking-tight text-ink">
            Dashboard
          </h1>
          <p className="mt-2 max-w-lg text-sm text-ink-muted">
            Create nostalgic stick-figure exercise illustrations and export client PDF handouts.
          </p>
        </motion.div>

        {/* Quick actions */}
        <QuickActions />

        {/* Stats row */}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <StatCard value={loading ? "—" : myExercises.length} label="Exercises" />
          <StatCard value={loading ? "—" : activePrograms.length} label="Programs" />
          <StatCard value={loading ? "—" : monthlyUsage.pdfExportCount} label="PDF exports" />
          <StatCard value={loading ? "—" : monthlyUsage.generationCount} label="Generated" />
        </div>

        {/* Main content grid */}
        <div className="grid grid-cols-12 gap-6">
          {/* Left column */}
          <div className="col-span-12 lg:col-span-7 space-y-6">
            {/* Recent sketches */}
            <DashboardPanel
              label="Recent work"
              title="Recent sketches"
              action={
                <a
                  href="/library"
                  className="text-[11px] font-mono text-ink-muted hover:text-accent transition"
                >
                  View all →
                </a>
              }
            >
              {loading ? (
                <p className="text-sm text-ink-muted py-4">Loading…</p>
              ) : recentExercises.length === 0 ? (
                <DashboardEmptyState
                  message="No recent sketches yet."
                  sub="Create your first exercise to get started."
                />
              ) : (
                <div className="flex gap-3 overflow-x-auto pb-1 snap-x">
                  {recentExercises.map((ex) => (
                    <div key={ex.id} className="snap-start flex-shrink-0">
                      <RecentExerciseCard exercise={ex} onClick={() => setSelected(ex)} />
                    </div>
                  ))}
                </div>
              )}
            </DashboardPanel>

            {/* Continue editing */}
            <DashboardPanel label="Pick up where you left off" title="Continue editing">
              {loading ? (
                <p className="text-sm text-ink-muted py-4">Loading…</p>
              ) : (
                <ContinueEditingCard target={continueTarget} onOpenExercise={setSelected} />
              )}
            </DashboardPanel>
          </div>

          {/* Right column */}
          <div className="col-span-12 lg:col-span-5 space-y-6">
            {/* Recent programs */}
            <DashboardPanel
              label="Programs"
              title="Recent programs"
              action={
                <a
                  href="/programs"
                  className="text-[11px] font-mono text-ink-muted hover:text-accent transition"
                >
                  View all →
                </a>
              }
            >
              {loading ? (
                <p className="text-sm text-ink-muted py-4">Loading…</p>
              ) : activePrograms.length === 0 ? (
                <DashboardEmptyState
                  message="No programs yet."
                  sub="Build a program to share with clients."
                />
              ) : (
                <RecentProgramsList programs={activePrograms} />
              )}
            </DashboardPanel>

            {/* Activity */}
            <DashboardPanel label="Recent" title="Activity">
              {loading ? (
                <p className="text-sm text-ink-muted py-4">Loading…</p>
              ) : (
                <ActivityList items={activity} />
              )}
            </DashboardPanel>
          </div>
        </div>

        {/* Quick sketches */}
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-ink-muted mb-1">
            Try a quick sketch
          </p>
          <DashboardExamples />
        </div>

        {/* Disclaimer */}
        <p className="text-xs italic text-ink-muted pb-20">
          Move Sketch is an exercise illustration and documentation aid. All exercises must be
          reviewed and approved by the qualified professional before being given to a client.
        </p>
      </div>

      {/* Corner decorations */}
      <DashboardDecorations />

      {/* Exercise editor modal */}
      {selected && (
        <div
          className="fixed inset-0 z-40 bg-black/30 sm:flex sm:items-center sm:justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="Edit exercise"
          onMouseDown={() => setSelected(null)}
        >
          <div
            className="relative flex h-full w-full flex-col overflow-hidden bg-paper sm:h-auto sm:max-h-[90vh] sm:max-w-lg sm:rounded-2xl sm:border sm:border-border sm:shadow-xl"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 flex shrink-0 items-center justify-between border-b border-border bg-paper px-4 py-3">
              <p className="font-serif font-semibold text-sm text-ink">Edit exercise</p>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-border bg-white text-ink-muted shadow-sm transition hover:bg-paper-elevated hover:text-ink focus:outline-none focus:ring-2 focus:ring-accent/40"
                aria-label="Close"
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
                  <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round"/>
                </svg>
              </button>
            </div>
            <div className="overflow-y-auto p-4">
              <ExerciseEditor
                exercise={selected}
                userId={user?.uid ?? ""}
                onUpdated={handleExerciseUpdated}
                onExportPdf={() => void handleExercisePdf(selected)}
                exporting={exportingId === selected.id}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
