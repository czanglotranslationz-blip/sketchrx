"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import {
  listPrograms,
  createProgram,
  deleteProgram,
  updateProgram,
  getClinicSettings,
  incrementMonthlyPdfExportCount,
  logDashboardActivity,
  listProgramTemplates,
  createProgramFromTemplate,
  disableProgramShare,
} from "@/lib/firestore";
import { fetchMeLimits } from "@/lib/meLimitsClient";
import { generateProgramPdf } from "@/lib/pdf";
import { exportProgramsAsZip, downloadZipBlob } from "@/lib/batch-pdf-export";
import type { ProgramTemplate } from "@/types/program-template";
import { TemplatePickerModal } from "@/components/programs/TemplatePickerModal";
import {
  BatchExportModal,
  type BatchExportRow,
} from "@/components/programs/BatchExportModal";
import type { ExerciseProgram } from "@/types/program";
import type { UserTier, ClinicSettings } from "@/types/user";
import { DEFAULT_DISCLAIMER } from "@/types/user";
import { UsageLimitModal } from "@/components/UsageLimitModal";
import { isUnlimited } from "@/lib/tiers";
import { ProgramCard } from "@/components/programs/ProgramCard";
import { ProgramEmptyState } from "@/components/programs/ProgramEmptyState";

export function ProgramsPageClient() {
  const { user, firebaseConfigured } = useAuth();
  const router = useRouter();

  const [programs, setPrograms] = useState<ExerciseProgram[]>([]);
  const [clinicSettings, setClinicSettings] = useState<ClinicSettings>({
    userId: "",
    clinicName: "",
    clinicianName: "",
    defaultDisclaimer: DEFAULT_DISCLAIMER,
    tier: "free",
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [userTier, setUserTier] = useState<UserTier>("free");
  const [programLimit, setProgramLimit] = useState<number>(5);
  const [showLimitModal, setShowLimitModal] = useState(false);
  const [idToken, setIdToken] = useState<string | null>(null);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showBatchExport, setShowBatchExport] = useState(false);
  const [batchRows, setBatchRows] = useState<BatchExportRow[]>([]);
  const [batchExporting, setBatchExporting] = useState(false);
  const [showTemplatePicker, setShowTemplatePicker] = useState(false);
  const [templates, setTemplates] = useState<ProgramTemplate[]>([]);
  const [templatesLoading, setTemplatesLoading] = useState(false);

  useEffect(() => {
    if (!user) {
      setIdToken(null);
      return;
    }
    void user.getIdToken().then(setIdToken);
  }, [user]);

  useEffect(() => {
    if (!firebaseConfigured || !user) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);

    Promise.all([listPrograms(user.uid), getClinicSettings(user.uid), fetchMeLimits()])
      .then(([ps, settings, meLimits]) => {
        if (cancelled) return;
        setPrograms(ps);
        setClinicSettings(settings);
        setUserTier(meLimits.tier);
        setProgramLimit(meLimits.limits.programLimit);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Could not load programs.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [firebaseConfigured, user]);

  async function handleCreate() {
    if (!user || !firebaseConfigured || !newTitle.trim()) return;

    if (!isUnlimited(programLimit) && programs.length >= programLimit) {
      setShowLimitModal(true);
      return;
    }

    setCreating(true);
    try {
      const program = await createProgram(user.uid, {
        title: newTitle.trim(),
        pdfStyle: clinicSettings.defaultPdfStyle,
      });
      setNewTitle("");
      setShowCreate(false);
      router.push(`/programs/${program.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create program.");
    } finally {
      setCreating(false);
    }
  }

  async function handleArchive(program: ExerciseProgram) {
    if (!user || !firebaseConfigured) return;
    await updateProgram(user.uid, program.id, { status: "archived" });
    setPrograms((prev) =>
      prev.map((p) => (p.id === program.id ? { ...p, status: "archived" } : p)),
    );
  }

  async function handleDelete(program: ExerciseProgram) {
    if (!user || !firebaseConfigured) return;
    await deleteProgram(user.uid, program.id);
    setPrograms((prev) => prev.filter((p) => p.id !== program.id));
  }

  async function handleRevokeShare(program: ExerciseProgram) {
    if (!user || !program.shareToken) return;
    await disableProgramShare(user.uid, program.id, program.shareToken);
    setPrograms((prev) =>
      prev.map((p) =>
        p.id === program.id ? { ...p, shareEnabled: false, status: "approved" } : p,
      ),
    );
  }

  async function openTemplatePicker() {
    if (!user) return;
    setShowTemplatePicker(true);
    setTemplatesLoading(true);
    try {
      setTemplates(await listProgramTemplates(user.uid));
    } finally {
      setTemplatesLoading(false);
    }
  }

  async function handleUseTemplate(template: ProgramTemplate) {
    if (!user) return;
    if (!isUnlimited(programLimit) && programs.filter((p) => p.status !== "archived").length >= programLimit) {
      setShowLimitModal(true);
      return;
    }
    const program = await createProgramFromTemplate(user.uid, template);
    setShowTemplatePicker(false);
    router.push(`/programs/${program.id}`);
  }

  function openBatchExport() {
    const selected = programs
      .filter((p) => p.status !== "archived")
      .filter((p) => selectedIds.has(p.id));
    if (selected.length === 0) return;
    setBatchRows(
      selected.map((p) => ({
        program: p,
        ephemeralLabel: "",
        include: true,
      })),
    );
    setShowBatchExport(true);
  }

  async function handleBatchExport(omitAllLabels: boolean) {
    if (!user) return;
    setBatchExporting(true);
    try {
      const items = batchRows
        .filter((r) => r.include)
        .map((r) => ({
          program: r.program,
          ephemeralLabel: omitAllLabels ? undefined : r.ephemeralLabel,
          omitLabel: omitAllLabels,
        }));
      const zip = await exportProgramsAsZip(items, clinicSettings);
      downloadZipBlob(zip);
      for (const { program } of items) {
        void incrementMonthlyPdfExportCount(user.uid);
        void logDashboardActivity(user.uid, {
          kind: "program_exported",
          label: program.title,
        });
      }
      setShowBatchExport(false);
      setSelectMode(false);
      setSelectedIds(new Set());
    } catch (e) {
      alert(e instanceof Error ? e.message : "Batch export failed.");
    } finally {
      setBatchExporting(false);
    }
  }

  async function handleExport(program: ExerciseProgram) {
    if (!user) return;
    if (program.items.length === 0) {
      alert("Add at least one exercise before exporting.");
      return;
    }
    await generateProgramPdf({ program, clinicSettings });
    const now = new Date();
    await updateProgram(user.uid, program.id, { exportedAt: now });
    setPrograms((prev) =>
      prev.map((p) => (p.id === program.id ? { ...p, exportedAt: now } : p)),
    );
    void Promise.all([
      incrementMonthlyPdfExportCount(user.uid),
      logDashboardActivity(user.uid, { kind: "program_exported", label: program.title }),
    ]);
  }

  if (!firebaseConfigured || !user) {
    return (
      <div className="mx-auto max-w-2xl">
        <h1 className="font-serif text-2xl font-semibold leading-snug text-ink">Programs</h1>
        <p className="mt-3 text-sm text-ink-muted">Sign in to manage your exercise programs.</p>
      </div>
    );
  }

  const visiblePrograms = programs.filter((p) => p.status !== "archived");
  const archivedPrograms = programs.filter((p) => p.status === "archived");
  const atProgramLimit = !isUnlimited(programLimit) && programs.filter((p) => p.status !== "archived").length >= programLimit;

  return (
    <div className="mx-auto max-w-5xl">
      <UsageLimitModal
        open={showLimitModal}
        onClose={() => setShowLimitModal(false)}
        limitType="program"
        currentTier={userTier}
        used={programs.length}
        limit={programLimit}
        idToken={idToken}
      />

      {/* Page header */}
      <p className="font-mono text-xs uppercase tracking-widest text-ink-muted">
        Programs · Exercise programs
      </p>
      <div className="mt-1 flex items-center justify-between gap-4 flex-wrap">
        <h1 className="font-serif text-2xl font-semibold leading-snug text-ink">Programs</h1>
        <div className="flex items-center gap-3">
          {!isUnlimited(programLimit) && (
            <span
              className={`text-xs font-medium px-2 py-1 rounded-full border ${
                atProgramLimit
                  ? "bg-red-50 text-red-700 border-red-200"
                  : "bg-gray-50 text-gray-500 border-gray-200"
              }`}
            >
              {visiblePrograms.length} / {programLimit} programs
            </span>
          )}
          <button
            type="button"
            onClick={() => void openTemplatePicker()}
            className="rounded-md border border-border px-4 py-2 text-sm font-medium text-ink hover:bg-paper-elevated transition min-h-[44px]"
          >
            From template
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectMode((v) => !v);
              if (selectMode) setSelectedIds(new Set());
            }}
            className="rounded-md border border-border px-4 py-2 text-sm font-medium text-ink hover:bg-paper-elevated transition min-h-[44px]"
          >
            {selectMode ? "Cancel select" : "Select"}
          </button>
          {selectMode && selectedIds.size > 0 && (
            <button
              type="button"
              onClick={openBatchExport}
              className="rounded-md border border-accent bg-accent/10 px-4 py-2 text-sm font-medium text-accent transition min-h-[44px]"
            >
              Export {selectedIds.size} PDFs
            </button>
          )}
          <button
            type="button"
            onClick={() => (atProgramLimit ? setShowLimitModal(true) : setShowCreate((v) => !v))}
            className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover transition min-h-[44px]"
          >
            New Program
          </button>
        </div>
      </div>
      <p className="mt-1.5 text-sm text-ink-muted">
        Build multi-exercise handout programs for your clients.
      </p>

      {/* Create form */}
      {showCreate && (
        <div className="mt-6 rounded-xl border border-border bg-paper-elevated p-5 shadow-sm space-y-4">
          <p className="text-sm font-medium text-ink">New program</p>
          <div className="flex gap-2 flex-wrap sm:flex-nowrap">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void handleCreate();
              }}
              placeholder="Program title…"
              autoFocus
              className="flex-1 min-w-0 rounded-md border border-border bg-white px-3 py-2 text-sm outline-none focus:border-accent focus:ring-1 focus:ring-accent"
            />
            <button
              type="button"
              disabled={creating || !newTitle.trim()}
              onClick={() => void handleCreate()}
              className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-50 transition min-h-[44px]"
            >
              {creating ? "Creating…" : "Create"}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowCreate(false);
                setNewTitle("");
              }}
              className="rounded-md border border-border px-3 py-2 text-sm text-ink-muted hover:text-ink hover:bg-paper-elevated transition min-h-[44px]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {error && (
        <p
          className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          role="alert"
        >
          {error}
        </p>
      )}

      {/* Program list */}
      {loading ? (
        <p className="mt-10 text-sm text-ink-muted">Loading…</p>
      ) : visiblePrograms.length === 0 && !showCreate ? (
        <div className="mt-8">
          <ProgramEmptyState
            onNew={() => (atProgramLimit ? setShowLimitModal(true) : setShowCreate(true))}
          />
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-5">
          {visiblePrograms.map((program) => (
            <ProgramCard
              key={program.id}
              program={program}
              onArchive={handleArchive}
              onDelete={handleDelete}
              onExport={handleExport}
              onRevokeShare={handleRevokeShare}
              selectable={selectMode}
              selected={selectedIds.has(program.id)}
              onSelectChange={(checked) => {
                setSelectedIds((prev) => {
                  const next = new Set(prev);
                  if (checked) next.add(program.id);
                  else next.delete(program.id);
                  return next;
                });
              }}
            />
          ))}
        </div>
      )}

      {/* Archived section */}
      {archivedPrograms.length > 0 && (
        <details className="mt-10">
          <summary className="cursor-pointer text-xs font-medium text-ink-muted hover:text-ink transition select-none">
            Archived programs ({archivedPrograms.length})
          </summary>
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            {archivedPrograms.map((program) => (
              <ProgramCard
                key={program.id}
                program={program}
                onDelete={handleDelete}
                muted
              />
            ))}
          </div>
        </details>
      )}

      <TemplatePickerModal
        open={showTemplatePicker}
        templates={templates}
        loading={templatesLoading}
        onSelect={(t) => void handleUseTemplate(t)}
        onClose={() => setShowTemplatePicker(false)}
      />

      <BatchExportModal
        open={showBatchExport}
        rows={batchRows}
        exporting={batchExporting}
        onRowsChange={setBatchRows}
        onExport={(omit) => void handleBatchExport(omit)}
        onClose={() => setShowBatchExport(false)}
      />
    </div>
  );
}
