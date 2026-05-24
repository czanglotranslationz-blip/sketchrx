"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ExerciseForm } from "@/components/ExerciseForm";
import { ExerciseEditor } from "@/components/ExerciseEditor";
import { PromptSuggestionChips } from "@/components/create/PromptSuggestionChips";
import { AIOptionsPanel } from "@/components/create/AIOptionsPanel";
import { SketchPreviewPanel } from "@/components/create/SketchPreviewPanel";
import { ReviewChecklist } from "@/components/create/ReviewChecklist";
import { GeneratedTextPreview } from "@/components/create/GeneratedTextPreview";
import { useAuth } from "@/lib/auth";
import { getAuth } from "firebase/auth";
import {
  normalizeExerciseName,
  findMatchingExercise,
  findSimilarExercises,
  getCanonicalExerciseKey,
} from "@/lib/exerciseMatching";
import {
  createExercise,
  getClinicSettings,
  getUserExercises,
  updateExercise,
  incrementMonthlyPdfExportCount,
  logDashboardActivity,
} from "@/lib/firestore";
import { fetchMeLimits } from "@/lib/meLimitsClient";
import { uploadBase64ImageToFirebaseStorage } from "@/lib/storage";
import { generateExercisePdf } from "@/lib/pdf";
import { readJsonResponse } from "@/lib/readJsonResponse";
import type { BodyArea, Equipment, Exercise, SketchStyle, AiGenerationOptions } from "@/types/exercise";
import { DEFAULT_AI_OPTIONS } from "@/types/exercise";
import type { ClinicSettings, UserTier } from "@/types/user";
import { DEFAULT_DISCLAIMER } from "@/types/user";
import { UsageLimitModal } from "@/components/UsageLimitModal";
import { isUnlimited } from "@/lib/tiers";
import { messageForGenerateExerciseError } from "@/lib/generateApiErrors";
import { getExerciseModerationMessage } from "@/lib/moderation";
import { isDeveloperMode } from "@/lib/developerMode";
import { buildProtectedApiHeaders } from "@/lib/protectedApi";

const DEV_MODE = isDeveloperMode();
const SKETCH_STYLE: SketchStyle = "Nostalgic sketch";

const PLACEHOLDER_B64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

type FormValues = {
  name: string;
  bodyArea: BodyArea;
  equipment: Equipment;
  sets: string;
  reps: string;
  frequency: string;
  notes: string;
};

const DEFAULT_FORM: FormValues = {
  name: "",
  bodyArea: "General",
  equipment: "None",
  sets: "",
  reps: "",
  frequency: "",
  notes: "",
};

type SimilarMatch = {
  exercise: Exercise;
  score: number;
  reason: string;
};

type Status =
  | { type: "idle" }
  | { type: "matching" }
  | { type: "generating" }
  | { type: "saving" }
  | { type: "error"; message: string }
  | { type: "done"; exercise: Exercise; reused: boolean; saveWarning?: string };

type GenerationDefaults = {
  keyPoints?: string[];
  sets?: string;
  reps?: string;
  frequency?: string;
  progressions?: string[];
  regressions?: string[];
};

function buildExercise(
  form: FormValues,
  normalizedName: string,
  canonicalKey: string,
  imageUrl: string,
  prompt: string,
  instructions: string[],
  createdBy: string,
  defaults?: GenerationDefaults,
): Omit<Exercise, "id"> {
  return {
    name: form.name,
    normalizedName,
    canonicalKey,
    bodyArea: form.bodyArea,
    equipment: form.equipment,
    style: SKETCH_STYLE,
    imageUrl,
    prompt,
    instructions,
    keyPoints: defaults?.keyPoints,
    sets: form.sets || defaults?.sets || "",
    reps: form.reps || defaults?.reps || "",
    frequency: form.frequency || defaults?.frequency || "",
    progressions: defaults?.progressions,
    regressions: defaults?.regressions,
    notes: form.notes,
    createdBy,
    createdAt: new Date(),
    updatedAt: new Date(),
    status: "draft",
    approved: false,
  };
}

export function CreatePageClient() {
  const { user, firebaseConfigured } = useAuth();
  const searchParams = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const reduceMotion = useReducedMotion();

  const [form, setForm] = useState<FormValues>(DEFAULT_FORM);
  const [aiOptions, setAiOptions] = useState<AiGenerationOptions>(DEFAULT_AI_OPTIONS);
  const [nameError, setNameError] = useState("");
  const [status, setStatus] = useState<Status>({ type: "idle" });
  const [clinicSettings, setClinicSettings] = useState<ClinicSettings>({
    userId: "",
    clinicName: "",
    clinicianName: "",
    defaultDisclaimer: DEFAULT_DISCLAIMER,
    tier: "free",
  });
  const [exporting, setExporting] = useState(false);
  const [devUrlInput, setDevUrlInput] = useState("");
  const [similarMatches, setSimilarMatches] = useState<SimilarMatch[]>([]);
  const [showSimilar, setShowSimilar] = useState(false);
  const [monthlyUsed, setMonthlyUsed] = useState(0);
  const [generationLimit, setGenerationLimit] = useState<number>(-1);
  const [userTier, setUserTier] = useState<UserTier>("free");
  const [showLimitModal, setShowLimitModal] = useState(false);
  const [idToken, setIdToken] = useState<string | null>(null);

  useEffect(() => {
    const prefill = searchParams.get("name");
    if (prefill) {
      setForm((prev) => ({ ...prev, name: decodeURIComponent(prefill) }));
    }
  }, [searchParams]);

  useEffect(() => {
    if (!user) {
      setIdToken(null);
      return;
    }
    void user.getIdToken().then(setIdToken);
  }, [user]);

  useEffect(() => {
    if (!user || !firebaseConfigured) return;
    void (async () => {
      try {
        const [settings, meLimits] = await Promise.all([
          getClinicSettings(user.uid),
          fetchMeLimits(),
        ]);
        const tier = meLimits.tier;
        if (settings) {
          setClinicSettings(settings);
          // Prefill dosage defaults from clinic settings when form fields are empty
          setForm((prev) => ({
            ...prev,
            sets: prev.sets || settings.defaultSets || "",
            reps: prev.reps || settings.defaultReps || "",
            frequency: prev.frequency || settings.defaultFrequency || "",
          }));
        }
        setMonthlyUsed(meLimits.generationsUsed);
        setUserTier(tier);
        setGenerationLimit(meLimits.effectiveGenerationLimit);
      } catch {
        // non-critical
      }
    })();
  }, [user, firebaseConfigured]);

  function moderationBlockMessage(): string | null {
    return getExerciseModerationMessage({
      exerciseName: form.name,
      notes: form.notes,
    });
  }

  async function persistExercise(
    base64OrDataUrl: string,
    prompt: string,
    instructions: string[],
    defaults?: GenerationDefaults,
  ): Promise<Exercise> {
    const blocked = moderationBlockMessage();
    if (blocked) {
      setStatus({ type: "error", message: blocked });
      throw new Error(blocked);
    }

    if (!user || !firebaseConfigured) {
      const imageUrl = base64OrDataUrl.startsWith("data:")
        ? base64OrDataUrl
        : `data:image/png;base64,${base64OrDataUrl}`;
      const normalizedName = normalizeExerciseName(form.name);
      const canonicalKey = getCanonicalExerciseKey({ name: form.name, bodyArea: form.bodyArea, equipment: form.equipment });
      return {
        id: "unsaved",
        ...buildExercise(form, normalizedName, canonicalKey, imageUrl, prompt, instructions, "", defaults),
      };
    }

    const normalizedName = normalizeExerciseName(form.name);
    const canonicalKey = getCanonicalExerciseKey({ name: form.name, bodyArea: form.bodyArea, equipment: form.equipment });
    const saved = await createExercise(user.uid, {
      ...buildExercise(form, normalizedName, canonicalKey, "", prompt, instructions, user.uid, defaults),
    });

    const rawB64 = base64OrDataUrl.startsWith("data:")
      ? base64OrDataUrl.split(",")[1] ?? base64OrDataUrl
      : base64OrDataUrl;

    const previewUrl = base64OrDataUrl.startsWith("data:")
      ? base64OrDataUrl
      : `data:image/png;base64,${rawB64}`;

    try {
      const imageUrl = await uploadBase64ImageToFirebaseStorage(
        user.uid,
        saved.id,
        rawB64,
      );
      await updateExercise(user.uid, saved.id, { imageUrl });
      return { ...saved, imageUrl };
    } catch (storageErr) {
      console.error("[persistExercise] Storage upload failed:", storageErr);
      // Draft is already in Firestore — keep preview working and surface a warning.
      return { ...saved, imageUrl: previewUrl };
    }
  }

  async function handleGenerate() {
    if (!form.name.trim()) {
      setNameError("Add an exercise name first.");
      setStatus({ type: "error", message: "Enter an exercise name." });
      return;
    }
    setNameError("");

    const moderated = moderationBlockMessage();
    if (moderated) {
      setStatus({ type: "error", message: moderated });
      return;
    }

    if (user && !DEV_MODE && !isUnlimited(generationLimit) && monthlyUsed >= generationLimit) {
      setShowLimitModal(true);
      return;
    }

    setStatus({ type: "matching" });
    setSimilarMatches([]);
    setShowSimilar(false);

    const normalizedName = normalizeExerciseName(form.name);

    if (user && firebaseConfigured) {
      try {
        const existing = await findMatchingExercise(
          user.uid, normalizedName, form.equipment, SKETCH_STYLE,
        );
        if (existing) {
          setStatus({ type: "done", exercise: existing, reused: true });
          return;
        }

        const allExercises = await getUserExercises(user.uid);
        const similar = findSimilarExercises(allExercises, {
          name: form.name,
          bodyArea: form.bodyArea,
          equipment: form.equipment,
        });
        if (similar.length > 0) {
          setSimilarMatches(similar);
          setShowSimilar(true);
          setStatus({ type: "idle" });
          return;
        }
      } catch {
        // continue to generation
      }
    }

    await doGenerate();
  }

  async function doGenerate() {
    setStatus({ type: "generating" });
    setShowSimilar(false);

    try {
      if (!user) {
        setStatus({ type: "error", message: "Sign in to generate exercises." });
        return;
      }

      const idToken = await getAuth().currentUser?.getIdToken();
      if (!idToken) {
        setStatus({ type: "error", message: "Session expired. Sign in again." });
        return;
      }

      const headers = await buildProtectedApiHeaders(idToken);
      const res = await fetch("/api/generate-exercise", {
        method: "POST",
        headers,
        body: JSON.stringify({
          exerciseName: form.name,
          notes: form.notes.trim() || undefined,
          bodyArea: form.bodyArea,
          equipment: form.equipment,
          style: SKETCH_STYLE,
          idToken,
          aiOptions,
          // Clinic AI preferences from settings
          sketchDetail: clinicSettings.sketchDetail,
          textDetail: clinicSettings.textDetail,
          conservativeMode: clinicSettings.conservativeMode,
        }),
      });

      type GenerateResponse = {
        imageBase64?: string;
        prompt?: string;
        suggestedInstructions?: string[];
        suggestedKeyPoints?: string[];
        suggestedSets?: string;
        suggestedReps?: string;
        suggestedFrequency?: string;
        suggestedProgressions?: string[];
        suggestedRegressions?: string[];
        error?: string;
        detail?: string;
        code?: string;
      };

      const data = await readJsonResponse<GenerateResponse>(res);

      if (!res.ok || !data.imageBase64) {
        setStatus({ type: "error", message: messageForGenerateExerciseError(data) });
        return;
      }

      const generationDefaults: GenerationDefaults | undefined =
        data.suggestedKeyPoints ||
        data.suggestedSets ||
        data.suggestedReps ||
        data.suggestedFrequency ||
        data.suggestedProgressions ||
        data.suggestedRegressions
          ? {
              keyPoints: data.suggestedKeyPoints,
              sets: data.suggestedSets,
              reps: data.suggestedReps,
              frequency: data.suggestedFrequency,
              progressions: data.suggestedProgressions,
              regressions: data.suggestedRegressions,
            }
          : undefined;

      setStatus({ type: "saving" });
      try {
        const exercise = await persistExercise(
          data.imageBase64,
          data.prompt ?? "",
          data.suggestedInstructions ?? [],
          generationDefaults,
        );
        setMonthlyUsed((n) => n + 1);
        const saveWarning =
          exercise.imageUrl.startsWith("data:") && exercise.id !== "unsaved"
            ? "Saved as a draft, but the sketch image could not be uploaded. Open it from your library and try generating again, or contact support if this keeps happening."
            : undefined;
        setStatus({ type: "done", exercise, reused: false, saveWarning });
      } catch (saveErr) {
        console.error("[create] save failed:", saveErr);
        const msg =
          saveErr instanceof Error
            ? saveErr.message
            : "Could not save to your library.";
        setStatus({
          type: "error",
          message: `Your sketch was generated but could not be saved: ${msg}`,
        });
      }
    } catch (e) {
      setStatus({ type: "error", message: e instanceof Error ? e.message : "Request failed." });
    }
  }

  async function handleUsePlaceholder() {
    if (!form.name.trim()) {
      setNameError("Enter an exercise name first.");
      setStatus({ type: "error", message: "Enter an exercise name first." });
      return;
    }
    setStatus({ type: "saving" });
    try {
      const exercise = await persistExercise(PLACEHOLDER_B64, "placeholder", [
        "This is a placeholder sketch for development testing.",
      ]);
      setStatus({ type: "done", exercise, reused: false });
    } catch (e) {
      setStatus({ type: "error", message: e instanceof Error ? e.message : "Failed." });
    }
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!form.name.trim()) {
      setNameError("Enter an exercise name before uploading an image.");
      setStatus({ type: "error", message: "Enter an exercise name before uploading an image." });
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result as string;
      const b64 = dataUrl.split(",")[1] ?? dataUrl;
      setStatus({ type: "saving" });
      try {
        const exercise = await persistExercise(b64, "uploaded-image", []);
        setStatus({ type: "done", exercise, reused: false });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Upload failed.";
        console.error("[dev upload] save failed:", err);
        setStatus({ type: "error", message: msg });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  }

  async function handlePasteUrl() {
    const url = devUrlInput.trim();
    if (!url) {
      setStatus({ type: "error", message: "Enter an image URL first." });
      return;
    }
    if (!form.name.trim()) {
      setNameError("Enter an exercise name first.");
      setStatus({ type: "error", message: "Enter an exercise name first." });
      return;
    }
    setStatus({ type: "saving" });
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Could not fetch image: HTTP ${res.status}`);
      const buf = await res.arrayBuffer();
      const b64 = btoa(
        new Uint8Array(buf).reduce((acc, b) => acc + String.fromCharCode(b), ""),
      );
      const exercise = await persistExercise(b64, `url:${url}`, []);
      setStatus({ type: "done", exercise, reused: false });
    } catch (e) {
      const normalizedName = normalizeExerciseName(form.name);
      const canonicalKey = getCanonicalExerciseKey({ name: form.name, bodyArea: form.bodyArea, equipment: form.equipment });
      const exercise: Exercise = {
        id: "unsaved",
        ...buildExercise(form, normalizedName, canonicalKey, url, `url:${url}`, [], user?.uid ?? ""),
      };
      console.warn("[dev] Could not fetch URL as base64, using URL directly:", e);
      setStatus({ type: "done", exercise, reused: false });
    }
  }

  async function handleExport() {
    if (status.type !== "done") return;
    setExporting(true);
    try {
      await generateExercisePdf(status.exercise, clinicSettings);
      if (user) {
        void Promise.all([
          incrementMonthlyPdfExportCount(user.uid),
          logDashboardActivity(user.uid, { kind: "exercise_exported", label: status.exercise.name }),
        ]);
      }
    } catch (e) {
      alert(e instanceof Error ? e.message : "PDF export failed.");
    } finally {
      setExporting(false);
    }
  }

  function handleExerciseUpdated(updated: Exercise) {
    if (status.type === "done") {
      setStatus({
        type: "done",
        exercise: updated,
        reused: status.reused,
        saveWarning: status.saveWarning,
      });
    }
  }

  function resetPreview() {
    setStatus({ type: "idle" });
    setSimilarMatches([]);
    setShowSimilar(false);
  }

  const isBusy =
    status.type === "matching" ||
    status.type === "generating" ||
    status.type === "saving";

  const STATUS_LABELS: Partial<Record<Status["type"], string>> = {
    matching: "Checking library for existing sketch…",
    generating: "Drawing your exercise…",
    saving: "Saving to your library…",
  };
  const statusLabel = STATUS_LABELS[status.type] ?? null;

  const effectiveLimit = DEV_MODE ? -1 : generationLimit;
  const remaining = isUnlimited(effectiveLimit) ? null : Math.max(0, effectiveLimit - monthlyUsed);
  const atGenLimit = !DEV_MODE && !isUnlimited(effectiveLimit) && monthlyUsed >= effectiveLimit;

  const fadeIn = reduceMotion
    ? {}
    : { initial: { opacity: 0, y: 6 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.35 } };

  return (
    <>
      <UsageLimitModal
        open={showLimitModal}
        onClose={() => setShowLimitModal(false)}
        limitType="generation"
        currentTier={userTier}
        used={monthlyUsed}
        limit={generationLimit}
        idToken={idToken}
      />

      {/* ── Page header ───────────────────────────────────────────────── */}
      <motion.div {...fadeIn} className="mb-8 flex items-start justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-ink-muted">
            Sketchpad · New exercise
          </p>
          <h1 className="mt-0.5 font-serif text-2xl font-semibold leading-snug tracking-tight text-ink">
            Create Exercise
          </h1>
          <p className="mt-2 text-sm text-ink-muted max-w-xl">
            {DEV_MODE
              ? "Developer Mode active — use the panel below to test without spending OpenAI credits."
              : "Describe the movement, choose the clinical details, then review the sketch before saving."}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2 mt-1">
          {DEV_MODE && (
            <span className="rounded border border-amber-300 bg-amber-100 px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-700">
              Dev Mode
            </span>
          )}
          {user && !DEV_MODE && remaining !== null && (
            <button
              type="button"
              onClick={() => setShowLimitModal(true)}
              className={`shrink-0 text-xs font-medium px-3 py-1.5 rounded-full border transition-colors ${
                atGenLimit
                  ? "bg-red-50 text-red-700 border-red-200 hover:bg-red-100"
                  : remaining <= 1
                  ? "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100"
                  : "bg-gray-50 text-gray-500 border-gray-200 hover:bg-gray-100"
              }`}
            >
              {atGenLimit ? "Limit reached" : `${remaining} generation${remaining === 1 ? "" : "s"} left`}
            </button>
          )}
        </div>
      </motion.div>

      {/* ── Two-column workspace ───────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">

        {/* LEFT: Controls (5/12) */}
        <motion.section
          {...fadeIn}
          className="lg:col-span-5 space-y-4"
        >
          {/* Exercise details card */}
          <div className="paper-card rounded-2xl p-6">
            <h2 className="mb-5 font-serif text-xl font-semibold text-ink">Exercise details</h2>
            <ExerciseForm
              values={form}
              onChange={(v) => {
                setForm(v);
                if (v.name.trim()) setNameError("");
              }}
              onSubmit={DEV_MODE ? undefined : () => void handleGenerate()}
              busy={isBusy}
              hideSubmit={DEV_MODE}
              nameError={nameError}
              afterNameSlot={
                <PromptSuggestionChips
                  bodyArea={form.bodyArea}
                  currentName={form.name}
                  onSelect={(name, suggested) =>
                    setForm((prev) => ({
                      ...prev,
                      name,
                      bodyArea: suggested.bodyArea ?? prev.bodyArea,
                      equipment: suggested.equipment ?? prev.equipment,
                    }))
                  }
                />
              }
            />

            {status.type === "error" && (
              <p
                className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700"
                role="alert"
              >
                {status.message}
              </p>
            )}
          </div>

          {/* AI options card */}
          <AIOptionsPanel value={aiOptions} onChange={setAiOptions} />

          {/* Similar exercise suggestions */}
          {showSimilar && similarMatches.length > 0 && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-3">
              <p className="text-sm font-medium text-amber-800">Possible existing exercises found</p>
              <p className="text-xs text-amber-700">
                Use an existing exercise, or generate a new one.
              </p>
              <ul className="space-y-2">
                {similarMatches.map(({ exercise, reason }) => (
                  <li
                    key={exercise.id}
                    className="flex items-center gap-3 rounded-lg border border-amber-200 bg-white px-3 py-2 text-sm"
                  >
                    {exercise.imageUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={exercise.imageUrl}
                        alt=""
                        className="h-10 w-10 rounded object-contain shrink-0 bg-gray-50"
                      />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-ink truncate">{exercise.name}</p>
                      <p className="text-xs text-ink-muted">{reason}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowSimilar(false);
                        setStatus({ type: "done", exercise, reused: true });
                      }}
                      className="shrink-0 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100 transition-colors"
                    >
                      Use this
                    </button>
                  </li>
                ))}
              </ul>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void doGenerate()}
                  className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover disabled:opacity-50 transition-colors"
                >
                  Generate New Anyway
                </button>
                <button
                  type="button"
                  onClick={() => setShowSimilar(false)}
                  className="rounded-lg border border-border px-3 py-1.5 text-xs text-ink-muted hover:text-ink hover:bg-paper-elevated transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Developer Mode panel */}
          {DEV_MODE && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 shadow-sm space-y-4">
              <p className="font-mono text-xs font-semibold uppercase tracking-widest text-amber-700">
                Developer Mode
              </p>
              <p className="text-xs text-amber-700">
                Test the full save → Firestore → Storage → PDF flow without calling OpenAI.
                Set <code className="font-mono">OPENAI_IMAGE_GENERATION_ENABLED=true</code> on
                the server to enable the Generate with OpenAI button.
              </p>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => {
                    if (!form.name.trim()) {
                      setNameError("Enter an exercise name before uploading an image.");
                      setStatus({ type: "error", message: "Enter an exercise name before uploading an image." });
                      return;
                    }
                    fileInputRef.current?.click();
                  }}
                  className="flex items-center gap-2 rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm font-medium text-amber-800 hover:bg-amber-100 disabled:opacity-50 transition-colors"
                >
                  <span aria-hidden>📁</span> Upload test image
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleFileUpload}
                />

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleUsePlaceholder()}
                  className="flex items-center gap-2 rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm font-medium text-amber-800 hover:bg-amber-100 disabled:opacity-50 transition-colors"
                >
                  <span aria-hidden>🖼</span> Use placeholder sketch
                </button>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleGenerate()}
                  className="flex items-center gap-2 rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm font-medium text-amber-800 hover:bg-amber-100 disabled:opacity-50 transition-colors sm:col-span-2"
                >
                  <span aria-hidden>✨</span>
                  {isBusy ? "Working…" : "Generate with OpenAI"}
                </button>
              </div>

              <div className="flex gap-2">
                <input
                  type="url"
                  value={devUrlInput}
                  onChange={(e) => setDevUrlInput(e.target.value)}
                  placeholder="Paste image URL…"
                  className="flex-1 rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-200"
                />
                <button
                  type="button"
                  disabled={isBusy || !devUrlInput.trim()}
                  onClick={() => void handlePasteUrl()}
                  className="rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm font-medium text-amber-800 hover:bg-amber-100 disabled:opacity-50 transition-colors"
                >
                  Use URL
                </button>
              </div>
            </div>
          )}

          {/* Disclaimer */}
          <p className="rounded-xl border border-accent/15 bg-accent/5 px-4 py-3 text-xs italic text-ink-muted">
            MoveSketch is an exercise illustration and documentation aid. All AI-generated images
            and text must be reviewed and approved by a qualified professional before being given
            to a client.
          </p>
        </motion.section>

        {/* RIGHT: Preview (7/12) */}
        <section className="lg:col-span-7">
          {/* Preview is sticky during form-filling so it stays visible while scrolling the left
              column. Once the editor appears (post-generation) the sticky is removed so the full
              right column scrolls normally without overlap. */}
          <div className={status.type !== "done" ? "lg:sticky lg:top-20" : ""}>
            <SketchPreviewPanel
              isLoading={isBusy}
              loadingLabel={statusLabel}
              exercise={status.type === "done" ? status.exercise : undefined}
              isReused={status.type === "done" ? status.reused : false}
              onGenerateAgain={resetPreview}
            />
          </div>

          {/* Review + edit content scrolls below the sticky preview */}
          {status.type === "done" && (
            <motion.div className="mt-4 space-y-4">
              {status.exercise.id === "unsaved" && (
                <p
                  className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
                  role="alert"
                >
                  This sketch is only on this page — sign in to save drafts to your library.
                </p>
              )}
              {status.saveWarning && (
                <p
                  className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
                  role="alert"
                >
                  {status.saveWarning}
                </p>
              )}
              <ReviewChecklist />
              <GeneratedTextPreview exercise={status.exercise} />
              <ExerciseEditor
                exercise={status.exercise}
                userId={user?.uid ?? ""}
                onUpdated={handleExerciseUpdated}
                onExportPdf={handleExport}
                onGenerateAgain={resetPreview}
                exporting={exporting}
                variant="create"
              />
            </motion.div>
          )}
        </section>

      </div>
    </>
  );
}
