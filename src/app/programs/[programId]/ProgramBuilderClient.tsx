"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth";
import {
  getProgram,
  updateProgram,
  getUserExercises,
  getClinicSettings,
  updateProgramItem,
  disableProgramShare,
  createProgramShareWithDefaults,
  extendProgramShare,
  markProgramReviewed,
  createProgramTemplateFromProgram,
} from "@/lib/firestore";
import { computeShareExpiresAt } from "@/lib/share-expiry";
import { programNeedsDraftWatermark } from "@/lib/pdf-program-helpers";
import type { ExerciseProgram, ProgramExerciseItem, ProgramMetadata, PdfStyle } from "@/types/program";
import type { Exercise } from "@/types/exercise";
import type { ClinicSettings } from "@/types/user";
import { DEFAULT_DISCLAIMER } from "@/types/user";
import { fetchMeLimits } from "@/lib/meLimitsClient";
import {
  effectiveExerciseCap,
  programExerciseLimitMessage,
} from "@/lib/programLimits";

import { ProgramHeader } from "@/components/programs/ProgramHeader";
import { ProgramExerciseCard } from "@/components/programs/ProgramExerciseCard";
import { AddFromLibraryPanel } from "@/components/programs/AddFromLibraryPanel";
import { ExportSharingPanel } from "@/components/programs/ExportSharingPanel";
import { ProgramPreviewModal } from "@/components/programs/ProgramPreviewModal";
import { ProgramPreviewPanel } from "@/components/programs/ProgramPreviewPanel";
import { DraftReviewGateModal } from "@/components/programs/DraftReviewGateModal";

type Props = { programId: string };

function generateShareToken(): string {
  const arr = new Uint8Array(18);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
}

function buildProgramItem(exercise: Exercise, order: number): ProgramExerciseItem {
  return {
    id: crypto.randomUUID(),
    exerciseId: exercise.id,
    name: exercise.name,
    imageUrl: exercise.imageUrl,
    bodyArea: exercise.bodyArea,
    equipment: exercise.equipment,
    instructions: [...exercise.instructions],
    sets: exercise.sets,
    reps: exercise.reps,
    frequency: exercise.frequency,
    notes: exercise.notes,
    attachments: exercise.attachments
      ?.filter((a) => a.clinicianApproved)
      .map((a) => ({
        id: a.id,
        label: a.label,
        url: a.url,
        type: a.type,
        clinicianApproved: a.clinicianApproved,
      })),
    order,
  };
}

export function ProgramBuilderClient({ programId }: Props) {
  const { user, firebaseConfigured } = useAuth();

  const [program, setProgram] = useState<ExerciseProgram | null>(null);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [clinicSettings, setClinicSettings] = useState<ClinicSettings>({
    userId: "",
    clinicName: "",
    clinicianName: "",
    defaultDisclaimer: DEFAULT_DISCLAIMER,
    tier: "free",
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [shareLoading, setShareLoading] = useState(false);
  const [shareError, setShareError] = useState("");
  const [shareLinksEnabled, setShareLinksEnabled] = useState(false);
  const [maxExercisesPerProgram, setMaxExercisesPerProgram] = useState(12);

  const [showPreview, setShowPreview] = useState(false);
  const [markingReviewed, setMarkingReviewed] = useState(false);
  const [draftGateOpen, setDraftGateOpen] = useState(false);
  const [draftGateAction, setDraftGateAction] = useState("export");
  const [draftGateResolver, setDraftGateResolver] = useState<((ok: boolean) => void) | null>(
    null,
  );
  const [activeSection, setActiveSection] = useState<string>("");
  const [showSectionInput, setShowSectionInput] = useState(false);
  const [sectionInputValue, setSectionInputValue] = useState("");

  useEffect(() => {
    if (!firebaseConfigured || !user) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);

    Promise.all([
      getProgram(user.uid, programId),
      getUserExercises(user.uid),
      getClinicSettings(user.uid),
      fetchMeLimits(),
    ])
      .then(([prog, exs, settings, meLimits]) => {
        if (cancelled) return;
        if (!prog) {
          setError("Program not found.");
          return;
        }
        setProgram(prog);
        setExercises(exs);
        setClinicSettings(settings);
        setShareLinksEnabled(meLimits.limits.shareLinksEnabled);
        setMaxExercisesPerProgram(meLimits.limits.maxExercisesPerProgram);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Could not load program.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [firebaseConfigured, user, programId]);

  // ─── Header save ────────────────────────────────────────────────────────────

  async function handleSaveHeader(updates: {
    title: string;
    metadata: ProgramMetadata;
    patientLabel?: string;
  }) {
    if (!user || !program) return;
    setSaving(true);
    try {
      await updateProgram(user.uid, program.id, {
        title: updates.title,
        metadata: updates.metadata,
        patientLabel: updates.patientLabel,
      });
      setProgram((p) =>
        p
          ? {
              ...p,
              title: updates.title,
              metadata: updates.metadata,
              patientLabel: updates.patientLabel,
            }
          : p,
      );
    } catch (e) {
      alert(e instanceof Error ? e.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  // ─── Exercise list ops ──────────────────────────────────────────────────────

  async function handleAddExercise(exercise: Exercise) {
    if (!user || !program) return;
    const cap = effectiveExerciseCap(maxExercisesPerProgram);
    if (program.items.length >= cap) {
      alert(programExerciseLimitMessage(maxExercisesPerProgram));
      return;
    }
    if (program.items.some((i) => i.exerciseId === exercise.id)) {
      return;
    }
    const order = program.items.length;
    const item = buildProgramItem(exercise, order);
    // Inherit active section
    const itemWithSection = activeSection ? { ...item, section: activeSection } : item;
    const updatedItems = [...program.items, itemWithSection];
    setSaving(true);
    try {
      await updateProgram(user.uid, program.id, { items: updatedItems });
      setProgram((p) => (p ? { ...p, items: updatedItems } : p));
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed to add exercise.");
    } finally {
      setSaving(false);
    }
  }

  async function handleRemoveItem(itemId: string) {
    if (!user || !program) return;
    const updatedItems = program.items
      .filter((i) => i.id !== itemId)
      .map((i, idx) => ({ ...i, order: idx }));
    setSaving(true);
    try {
      await updateProgram(user.uid, program.id, { items: updatedItems });
      setProgram((p) => (p ? { ...p, items: updatedItems } : p));
    } catch (e) {
      alert(e instanceof Error ? e.message : "Remove failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleMoveItem(itemId: string, direction: "up" | "down") {
    if (!user || !program) return;
    const items = [...program.items];
    const idx = items.findIndex((i) => i.id === itemId);
    if (idx < 0) return;
    const swapIdx = direction === "up" ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= items.length) return;
    [items[idx], items[swapIdx]] = [items[swapIdx], items[idx]];
    const reordered = items.map((i, n) => ({ ...i, order: n }));
    setSaving(true);
    try {
      await updateProgram(user.uid, program.id, { items: reordered });
      setProgram((p) => (p ? { ...p, items: reordered } : p));
    } catch (e) {
      alert(e instanceof Error ? e.message : "Reorder failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveItemEdit(itemId: string, edits: Partial<ProgramExerciseItem>) {
    if (!user || !program) return;
    setSaving(true);
    try {
      await updateProgramItem(user.uid, program.id, itemId, edits);
      setProgram((p) => {
        if (!p) return p;
        return {
          ...p,
          items: p.items.map((i) => (i.id === itemId ? { ...i, ...edits } : i)),
        };
      });
    } catch (e) {
      alert(e instanceof Error ? e.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  // ─── Sections ───────────────────────────────────────────────────────────────

  function handleAddSection() {
    setSectionInputValue("");
    setShowSectionInput(true);
  }

  function handleSectionInputConfirm() {
    const title = sectionInputValue.trim();
    if (title) setActiveSection(title);
    setShowSectionInput(false);
    setSectionInputValue("");
  }

  // ─── PDF style ──────────────────────────────────────────────────────────────

  async function handleStyleChange(style: PdfStyle) {
    if (!user || !program) return;
    await updateProgram(user.uid, program.id, { pdfStyle: style });
    setProgram((p) => (p ? { ...p, pdfStyle: style } : p));
  }

  // ─── Share ──────────────────────────────────────────────────────────────────

  function needsDraftGate(): boolean {
    return program ? programNeedsDraftWatermark(program) : false;
  }

  async function handleBeforeExport(): Promise<boolean> {
    if (!needsDraftGate()) return true;
    return new Promise((resolve) => {
      setDraftGateAction("export this PDF");
      setDraftGateResolver(() => resolve);
      setDraftGateOpen(true);
    });
  }

  async function handleBeforeShare(): Promise<boolean> {
    if (!needsDraftGate()) return true;
    return new Promise((resolve) => {
      setDraftGateAction("create a share link");
      setDraftGateResolver(() => resolve);
      setDraftGateOpen(true);
    });
  }

  async function handleMarkReviewed() {
    if (!user || !program) return;
    setMarkingReviewed(true);
    try {
      await markProgramReviewed(user.uid, program.id);
      const now = new Date();
      setProgram((p) =>
        p ? { ...p, status: "approved", reviewedAt: now } : p,
      );
    } catch (e) {
      alert(e instanceof Error ? e.message : "Could not mark as reviewed.");
    } finally {
      setMarkingReviewed(false);
    }
  }

  async function handleSaveAsTemplate() {
    if (!user || !program || program.items.length === 0) return;
    const name = window.prompt("Template name", program.title);
    if (!name?.trim()) return;
    try {
      await createProgramTemplateFromProgram(user.uid, program, name.trim());
      alert("Template saved.");
    } catch (e) {
      alert(e instanceof Error ? e.message : "Could not save template.");
    }
  }

  async function handleEnableShare() {
    if (!user || !program) return;
    if (!shareLinksEnabled) {
      setShareError("Share links are not available on your current plan.");
      return;
    }
    setShareLoading(true);
    setShareError("");
    try {
      const token = generateShareToken();
      const expiresAt = computeShareExpiresAt(clinicSettings);
      await createProgramShareWithDefaults(
        user.uid,
        program.id,
        token,
        clinicSettings,
        program.title,
        expiresAt,
      );
      setProgram((p) =>
        p
          ? {
              ...p,
              shareEnabled: true,
              shareToken: token,
              shareExpiresAt: expiresAt,
              status: "shared",
            }
          : p,
      );
    } catch (e) {
      setShareError(e instanceof Error ? e.message : "Failed to create share link.");
    } finally {
      setShareLoading(false);
    }
  }

  async function handleDisableShare() {
    if (!user || !program?.shareToken) return;
    setShareLoading(true);
    setShareError("");
    try {
      await disableProgramShare(user.uid, program.id, program.shareToken);
      setProgram((p) => (p ? { ...p, shareEnabled: false, status: "approved" } : p));
    } catch (e) {
      setShareError(e instanceof Error ? e.message : "Failed to disable share link.");
    } finally {
      setShareLoading(false);
    }
  }

  async function handleExtendShare() {
    if (!user || !program?.shareToken) return;
    setShareLoading(true);
    try {
      const expiresAt =
        computeShareExpiresAt(clinicSettings) ??
        new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      await extendProgramShare(user.uid, program.id, program.shareToken, expiresAt);
      setProgram((p) => (p ? { ...p, shareExpiresAt: expiresAt } : p));
    } catch (e) {
      setShareError(e instanceof Error ? e.message : "Could not extend link.");
    } finally {
      setShareLoading(false);
    }
  }

  function handleCopyLink() {
    if (!program?.shareToken) return;
    const url = `${window.location.origin}/share/${program.shareToken}`;
    void navigator.clipboard.writeText(url);
  }

  function closeDraftGate(proceed: boolean) {
    setDraftGateOpen(false);
    draftGateResolver?.(proceed);
    setDraftGateResolver(null);
  }

  // ─── Derived data ────────────────────────────────────────────────────────────

  const sortedItems = useMemo(
    () => (program ? [...program.items].sort((a, b) => a.order - b.order) : []),
    [program],
  );

  const existingIds = useMemo(
    () => new Set(program?.items.map((i) => i.exerciseId) ?? []),
    [program],
  );

  // Group items by section for display
  type SectionGroup = { section: string | null; items: ProgramExerciseItem[] };
  const sectionGroups = useMemo((): SectionGroup[] => {
    const groups: SectionGroup[] = [];
    for (const item of sortedItems) {
      const s = item.section ?? null;
      const last = groups[groups.length - 1];
      if (last && last.section === s) {
        last.items.push(item);
      } else {
        groups.push({ section: s, items: [item] });
      }
    }
    return groups;
  }, [sortedItems]);

  // ─── Render states ───────────────────────────────────────────────────────────

  if (!firebaseConfigured || !user) {
    return (
      <div className="mx-auto max-w-2xl">
        <p className="text-sm text-ink-muted">Sign in to build programs.</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl">
        <p className="text-sm text-ink-muted">Loading program…</p>
      </div>
    );
  }

  if (error || !program) {
    return (
      <div className="mx-auto max-w-5xl">
        <p className="text-sm text-red-600">{error ?? "Program not found."}</p>
        <Link
          href="/programs"
          className="mt-3 inline-block text-sm font-medium text-accent hover:underline"
        >
          Back to Programs
        </Link>
      </div>
    );
  }

  return (
    <>
      {/* Preview modal (mobile + desktop) */}
      {showPreview && (
        <ProgramPreviewModal
          program={program}
          clinicSettings={clinicSettings}
          onClose={() => setShowPreview(false)}
          userId={user?.uid}
        />
      )}

      <div className="mx-auto max-w-6xl">
        {/* Two-column builder layout */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
          {/* ── Left: Builder ───────────────────────────────────────── */}
          <main className="xl:col-span-7 space-y-6">
            {/* Program header */}
            <ProgramHeader
              program={program}
              saving={saving}
              onSave={handleSaveHeader}
              onMarkReviewed={handleMarkReviewed}
              markingReviewed={markingReviewed}
            />

            <div className="flex gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => void handleSaveAsTemplate()}
                disabled={program.items.length === 0}
                className="rounded-md border border-border px-3 py-1.5 text-xs font-medium text-ink-muted hover:text-ink hover:bg-paper-elevated disabled:opacity-50 transition"
              >
                Save as template
              </button>
            </div>

            {/* Clinical reminder */}
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-md px-3 py-2 leading-relaxed">
              Review all exercises and dosage carefully before sharing this program with a client.
            </p>

            {/* Mobile: preview + export buttons */}
            <div className="xl:hidden flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setShowPreview(true)}
                className="w-full rounded-md border border-border bg-paper px-4 py-3 text-sm font-medium text-ink hover:bg-paper-elevated transition"
              >
                Preview handout
              </button>
            </div>

            {/* Exercise list */}
            <div className="rounded-xl border border-border bg-paper-elevated p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <h2 className="text-sm font-medium text-ink">
                  Exercises in this program
                </h2>
                <div className="flex gap-2 items-center">
                  {activeSection && (
                    <span className="text-xs text-ink-muted bg-paper border border-border rounded-full px-2.5 py-1">
                      Section: <span className="font-medium text-ink">{activeSection}</span>
                      <button
                        type="button"
                        onClick={() => setActiveSection("")}
                        className="ml-1.5 text-ink-muted/60 hover:text-red-400 transition"
                        aria-label="Clear section"
                      >
                        ×
                      </button>
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleAddSection}
                    className="rounded-md border border-border px-3 min-h-10 text-xs font-medium text-ink-muted hover:text-ink hover:bg-paper-elevated transition"
                  >
                    + Add section
                  </button>
                </div>
              </div>

              {/* Inline section name input — replaces browser prompt() */}
              {showSectionInput && (
                <div className="flex gap-2 items-center rounded-lg border border-border bg-paper-elevated p-3">
                  <input
                    type="text"
                    autoFocus
                    value={sectionInputValue}
                    onChange={(e) => setSectionInputValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleSectionInputConfirm();
                      if (e.key === "Escape") { setShowSectionInput(false); setSectionInputValue(""); }
                    }}
                    placeholder="Section name (e.g. Warm-up)"
                    className="flex-1 rounded-md border border-border bg-white px-3 py-2 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-ring min-h-11 text-base sm:text-sm"
                  />
                  <button
                    type="button"
                    onClick={handleSectionInputConfirm}
                    className="rounded-md bg-accent px-3 min-h-11 text-sm font-medium text-white hover:bg-accent-hover transition"
                  >
                    Add
                  </button>
                  <button
                    type="button"
                    onClick={() => { setShowSectionInput(false); setSectionInputValue(""); }}
                    className="rounded-md border border-border px-3 min-h-11 text-sm text-ink-muted hover:text-ink hover:bg-paper-elevated transition"
                  >
                    Cancel
                  </button>
                </div>
              )}

              {sortedItems.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border bg-paper p-8 text-center">
                  <p className="text-sm text-ink-muted">
                    No exercises yet — add from the library below.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {sectionGroups.map((group, gi) => (
                    <div key={gi}>
                      {group.section && (
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-[11px] font-semibold text-ink-muted uppercase tracking-wider">
                            {group.section}
                          </span>
                          <div className="flex-1 border-t border-border" />
                        </div>
                      )}
                      <ol className="space-y-3">
                        {group.items.map((item) => {
                          const globalIdx = sortedItems.findIndex((i) => i.id === item.id);
                          return (
                            <ProgramExerciseCard
                              key={item.id}
                              item={item}
                              idx={globalIdx}
                              total={sortedItems.length}
                              saving={saving}
                              onMoveUp={() => void handleMoveItem(item.id, "up")}
                              onMoveDown={() => void handleMoveItem(item.id, "down")}
                              onRemove={() => void handleRemoveItem(item.id)}
                              onSaveEdit={(edits) => handleSaveItemEdit(item.id, edits)}
                            />
                          );
                        })}
                      </ol>
                    </div>
                  ))}
                  {!sectionGroups.some((g) => g.section === null) && sectionGroups.length > 0 && (
                    <p className="text-[11px] text-ink-muted font-mono text-center">
                      New exercises will be added to section:{" "}
                      <span className="text-ink">{activeSection || "default"}</span>
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Add from library */}
            <AddFromLibraryPanel
              exercises={exercises}
              existingIds={existingIds}
              saving={saving}
              onAdd={handleAddExercise}
            />

            {/* Mobile: export/share panel */}
            <div className="xl:hidden">
              <ExportSharingPanel
                program={program}
                clinicSettings={clinicSettings}
                userId={user?.uid}
                shareLoading={shareLoading}
                shareError={shareError}
                onEnableShare={handleEnableShare}
                onDisableShare={handleDisableShare}
                onExtendShare={handleExtendShare}
                onCopyLink={handleCopyLink}
                onStyleChange={handleStyleChange}
                onPreview={() => setShowPreview(true)}
                onBeforeExport={handleBeforeExport}
                onBeforeShare={handleBeforeShare}
              />
            </div>
          </main>

          {/* ── Right: Preview + Export (desktop only) ──────────────── */}
          <aside className="hidden xl:block xl:col-span-5">
            <div className="sticky top-6 space-y-6">
              <ProgramPreviewPanel
                program={program}
                clinicSettings={clinicSettings}
                onFullPreview={() => setShowPreview(true)}
              />

              <ExportSharingPanel
                program={program}
                clinicSettings={clinicSettings}
                userId={user?.uid}
                shareLoading={shareLoading}
                shareError={shareError}
                onEnableShare={handleEnableShare}
                onDisableShare={handleDisableShare}
                onExtendShare={handleExtendShare}
                onCopyLink={handleCopyLink}
                onStyleChange={handleStyleChange}
                onPreview={() => setShowPreview(true)}
                onBeforeExport={handleBeforeExport}
                onBeforeShare={handleBeforeShare}
              />
            </div>
          </aside>
        </div>
      </div>

      <DraftReviewGateModal
        open={draftGateOpen}
        actionLabel={draftGateAction}
        onReviewNow={() => {
          closeDraftGate(false);
          void handleMarkReviewed();
        }}
        onProceedAnyway={() => closeDraftGate(true)}
        onCancel={() => closeDraftGate(false)}
      />
    </>
  );
}
