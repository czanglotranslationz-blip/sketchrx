"use client";

import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from "firebase/firestore";
import { getFirebaseDb } from "@/lib/firebase";
import {
  assertCanAddExerciseToProgram,
  ABSOLUTE_MAX_EXERCISES_PER_PROGRAM,
} from "@/lib/programLimits";
import type {
  Exercise,
  Equipment,
  ExerciseStorage,
  SketchStyle,
  ExerciseAttachment,
} from "@/types/exercise";
import type {
  ExerciseProgram,
  ProgramExerciseItem,
  ProgramMetadata,
  ProgramStatus,
  PdfStyle,
} from "@/types/program";
import type { ProgramTemplate } from "@/types/program-template";
import { computeShareExpiresAt } from "@/lib/share-expiry";
import type { ClinicSettings, SketchDetail, TextDetail, TierLimits, UserTier } from "@/types/user";
import { DEFAULT_DISCLAIMER } from "@/types/user";
import { DEFAULT_TIER_LIMITS, resolveTierLimits, TIER_ORDER } from "@/lib/tiers";

// ─── Collection helpers ───────────────────────────────────────────────────────

/**
 * Shared exercise library — top-level collection accessible to all
 * authenticated users. Not scoped to any individual clinic/user.
 * Contains exercise illustrations and templates, NOT patient-linked data.
 * Patient-linked data (programs, usage, audit logs) remains under clinics/{userId}.
 */
function exercisesCol() {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firestore is not configured.");
  return collection(db, "sharedExercises");
}

function exerciseDocRef(exerciseId: string) {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firestore is not configured.");
  return doc(db, "sharedExercises", exerciseId);
}

function legacyExerciseDocRef(userId: string, exerciseId: string) {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firestore is not configured.");
  return doc(db, "clinics", userId, "exercises", exerciseId);
}

/** Resolves the Firestore doc ref used for updates (shared vs legacy clinic path). */
async function resolveExerciseUpdateRef(
  userId: string,
  exerciseId: string,
  storage?: ExerciseStorage,
) {
  if (storage === "legacy") {
    return legacyExerciseDocRef(userId, exerciseId);
  }
  if (storage === "shared") {
    return exerciseDocRef(exerciseId);
  }

  const sharedRef = exerciseDocRef(exerciseId);
  const sharedSnap = await getDoc(sharedRef);
  if (sharedSnap.exists()) return sharedRef;

  const legacyRef = legacyExerciseDocRef(userId, exerciseId);
  const legacySnap = await getDoc(legacyRef);
  if (legacySnap.exists()) return legacyRef;

  throw new Error("Exercise not found.");
}

function clinicDoc(userId: string) {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firestore is not configured.");
  return doc(db, "clinics", userId);
}

// ─── Firestore → domain type ──────────────────────────────────────────────────

function toDate(v: unknown): Date {
  if (v instanceof Date) return v;
  if (v && typeof (v as Timestamp).toDate === "function")
    return (v as Timestamp).toDate();
  return new Date();
}

function toExercise(
  id: string,
  data: Record<string, unknown>,
  storage?: ExerciseStorage,
): Exercise {
  const rawAttachments = Array.isArray(data.attachments)
    ? (data.attachments as Record<string, unknown>[]).map(
        (a): ExerciseAttachment => ({
          id: String(a.id ?? ""),
          label: String(a.label ?? ""),
          url: String(a.url ?? ""),
          type: (a.type as ExerciseAttachment["type"]) ?? "other",
          clinicianApproved: Boolean(a.clinicianApproved ?? false),
          createdAt: toDate(a.createdAt),
        }),
      )
    : undefined;

  const rawSafety = data.safety
    ? {
        moderationPassed: Boolean(
          (data.safety as Record<string, unknown>).moderationPassed ?? true,
        ),
        blockedReason: (data.safety as Record<string, unknown>).blockedReason
          ? String((data.safety as Record<string, unknown>).blockedReason)
          : undefined,
        reviewedByClinician: Boolean(
          (data.safety as Record<string, unknown>).reviewedByClinician ?? false,
        ),
      }
    : undefined;

  return {
    id,
    name: String(data.name ?? ""),
    normalizedName: String(data.normalizedName ?? ""),
    canonicalKey: data.canonicalKey ? String(data.canonicalKey) : undefined,
    bodyArea: (data.bodyArea as Exercise["bodyArea"]) ?? "General",
    equipment: (data.equipment as Exercise["equipment"]) ?? "None",
    style: (data.style as Exercise["style"]) ?? "Nostalgic sketch",
    imageUrl: String(data.imageUrl ?? ""),
    prompt: String(data.prompt ?? ""),
    instructions: Array.isArray(data.instructions)
      ? (data.instructions as string[])
      : [],
    keyPoints: Array.isArray(data.keyPoints)
      ? (data.keyPoints as string[])
      : undefined,
    sets: String(data.sets ?? ""),
    reps: String(data.reps ?? ""),
    time: data.time ? String(data.time) : undefined,
    frequency: String(data.frequency ?? ""),
    progressions: Array.isArray(data.progressions)
      ? (data.progressions as string[])
      : undefined,
    regressions: Array.isArray(data.regressions)
      ? (data.regressions as string[])
      : undefined,
    notes: String(data.notes ?? ""),
    attachments: rawAttachments,
    status: (data.status as Exercise["status"]) ?? (data.approved ? "approved" : "draft"),
    approved: Boolean(data.approved ?? false),
    safety: rawSafety,
    createdBy: String(data.createdBy ?? ""),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
    tags: Array.isArray(data.tags)
      ? (data.tags as string[]).filter((t) => typeof t === "string")
      : undefined,
    folder: data.folder ? String(data.folder) : undefined,
    ...(storage ? { storage } : {}),
  };
}

// ─── Exercise CRUD ────────────────────────────────────────────────────────────

/** Firestore rejects `undefined` field values on write. */
export function stripUndefinedFields<T extends Record<string, unknown>>(
  data: T,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(data).filter(([, v]) => v !== undefined),
  );
}

export async function createExercise(
  userId: string,
  data: Omit<Exercise, "id" | "createdAt" | "updatedAt">,
): Promise<Exercise> {
  const col = exercisesCol();
  const ref = await addDoc(
    col,
    stripUndefinedFields({
      ...data,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }),
  );
  return { ...data, id: ref.id, createdAt: new Date(), updatedAt: new Date() };
}

export async function getExerciseById(
  exerciseId: string,
): Promise<Exercise | null> {
  const db = getFirebaseDb();
  if (!db) return null;
  const snap = await getDoc(exerciseDocRef(exerciseId));
  if (!snap.exists()) return null;
  return toExercise(snap.id, snap.data() as Record<string, unknown>);
}

/**
 * Returns all exercises visible to the current user.
 *
 * Reads from `sharedExercises` (new path) PLUS the legacy
 * `clinics/{userId}/exercises` sub-collection so that exercises created
 * before the shared-library migration continue to appear.
 *
 * New exercises are always saved to `sharedExercises`.
 * Legacy exercises are tagged with `storage: "legacy"` for correct updates.
 */
export async function getAllExercises(userId?: string): Promise<Exercise[]> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firestore is not configured.");

  const sharedCol = exercisesCol();
  const sharedQ = query(sharedCol, orderBy("createdAt", "desc"), limit(200));
  const sharedSnap = await getDocs(sharedQ);
  const sharedExs = sharedSnap.docs.map((d) =>
    toExercise(d.id, d.data() as Record<string, unknown>),
  );

  if (!userId) return sharedExs;

  // Also fetch exercises from the legacy clinics/{userId}/exercises path
  try {
    const legacyCol = collection(db, "clinics", userId, "exercises");
    const legacyQ = query(legacyCol, orderBy("createdAt", "desc"), limit(200));
    const legacySnap = await getDocs(legacyQ);
    const sharedIds = new Set(sharedExs.map((e) => e.id));
    const legacyExs = legacySnap.docs
      .map((d) => {
        const ex = toExercise(
          d.id,
          d.data() as Record<string, unknown>,
          "legacy",
        );
        // Legacy docs may omit createdBy; clinic path ownership is the signed-in user.
        if (!ex.createdBy && userId) {
          return { ...ex, createdBy: userId };
        }
        return ex;
      })
      .filter((e) => !sharedIds.has(e.id));

    if (legacyExs.length === 0) return sharedExs;

    return [...sharedExs, ...legacyExs].sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
    );
  } catch (e) {
    if (process.env.NODE_ENV === "development") {
      console.warn("[getAllExercises] Could not fetch legacy exercises:", e);
    }
    return sharedExs;
  }
}

/**
 * Returns all exercises for a user, including their legacy exercises.
 * Pass userId to include the pre-migration clinics/{userId}/exercises path.
 */
export async function getUserExercises(userId: string): Promise<Exercise[]> {
  return getAllExercises(userId);
}

export async function searchExercises(
  userId: string,
  searchQuery: string,
): Promise<Exercise[]> {
  const all = await getAllExercises(userId);
  if (!searchQuery.trim()) return all;
  const lower = searchQuery.toLowerCase();
  return all.filter((e) => e.name.toLowerCase().includes(lower));
}

export async function findMatchingExercise(
  _userId: string,
  normalizedName: string,
  equipment: Equipment,
  style: SketchStyle,
): Promise<Exercise | null> {
  const col = exercisesCol();
  const q = query(
    col,
    where("normalizedName", "==", normalizedName),
    where("equipment", "==", equipment),
    where("style", "==", style),
    limit(1),
  );
  const snap = await getDocs(q);
  if (snap.empty) return null;
  return toExercise(
    snap.docs[0].id,
    snap.docs[0].data() as Record<string, unknown>,
  );
}

export async function updateExercise(
  userId: string,
  exerciseId: string,
  data: Partial<Omit<Exercise, "id" | "createdAt" | "storage">>,
  options?: { storage?: ExerciseStorage },
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firestore is not configured.");
  const clean = stripUndefinedFields({
    ...data,
    updatedAt: serverTimestamp(),
  });
  const ref = await resolveExerciseUpdateRef(
    userId,
    exerciseId,
    options?.storage,
  );
  await updateDoc(ref, clean);
}

// ─── Clinic settings ──────────────────────────────────────────────────────────

const VALID_PDF_STYLES: PdfStyle[] = [
  "clinical_clean",
  "sketch_notebook",
  "patient_friendly",
  "minimal_monochrome",
  "print_a4",
];
const VALID_SKETCH_DETAIL: SketchDetail[] = ["simple", "standard", "detailed"];
const VALID_TEXT_DETAIL: TextDetail[] = ["brief", "standard", "detailed"];

export async function saveClinicSettings(
  userId: string,
  data: Omit<ClinicSettings, "userId" | "tier">,
): Promise<void> {
  await setDoc(
    clinicDoc(userId),
    { ...data, userId, updatedAt: serverTimestamp() },
    { merge: true },
  );
}

export async function getClinicSettings(
  userId: string,
): Promise<ClinicSettings> {
  const snap = await getDoc(clinicDoc(userId));
  if (!snap.exists()) {
    return {
      userId,
      clinicName: "",
      clinicianName: "",
      defaultDisclaimer: DEFAULT_DISCLAIMER,
      tier: "free",
    };
  }
  const d = snap.data() as Record<string, unknown>;
  const rawTier = d.tier as string | undefined;
  const tier: UserTier = TIER_ORDER.includes(rawTier as UserTier)
    ? (rawTier as UserTier)
    : "free";

  const rawPdfStyle = d.defaultPdfStyle as string | undefined;
  const rawSketchDetail = d.sketchDetail as string | undefined;
  const rawTextDetail = d.textDetail as string | undefined;

  return {
    userId,
    clinicName: (d.clinicName as string | undefined) ?? "",
    clinicianName: (d.clinicianName as string | undefined) ?? "",
    logoUrl: d.logoUrl as string | undefined,
    defaultDisclaimer: (d.defaultDisclaimer as string | undefined) ?? DEFAULT_DISCLAIMER,
    tier,
    brandColor: d.brandColor as string | undefined,
    pdfFooter: d.pdfFooter as string | undefined,
    defaultSets: d.defaultSets as string | undefined,
    defaultReps: d.defaultReps as string | undefined,
    defaultFrequency: d.defaultFrequency as string | undefined,
    defaultPdfStyle: VALID_PDF_STYLES.includes(rawPdfStyle as PdfStyle)
      ? (rawPdfStyle as PdfStyle)
      : undefined,
    sketchDetail: VALID_SKETCH_DETAIL.includes(rawSketchDetail as SketchDetail)
      ? (rawSketchDetail as SketchDetail)
      : undefined,
    textDetail: VALID_TEXT_DETAIL.includes(rawTextDetail as TextDetail)
      ? (rawTextDetail as TextDetail)
      : undefined,
    conservativeMode: typeof d.conservativeMode === "boolean" ? d.conservativeMode : undefined,
    defaultShareExpiryDays:
      typeof d.defaultShareExpiryDays === "number" ? d.defaultShareExpiryDays : undefined,
    omitHandoutLabelOnShare:
      typeof d.omitHandoutLabelOnShare === "boolean" ? d.omitHandoutLabelOnShare : undefined,
  };
}

// ─── Exercise status helpers ──────────────────────────────────────────────────

export async function approveExercise(
  userId: string,
  exerciseId: string,
  options?: { storage?: ExerciseStorage },
): Promise<void> {
  await updateExercise(
    userId,
    exerciseId,
    { status: "approved", approved: true },
    options,
  );
}

/** Revert an exercise from approved → draft without archiving it. */
export async function setExerciseDraft(
  userId: string,
  exerciseId: string,
  options?: { storage?: ExerciseStorage },
): Promise<void> {
  await updateExercise(
    userId,
    exerciseId,
    { status: "draft", approved: false },
    options,
  );
}

export async function archiveExercise(
  userId: string,
  exerciseId: string,
  options?: { storage?: ExerciseStorage },
): Promise<void> {
  await updateExercise(
    userId,
    exerciseId,
    { status: "archived", approved: false },
    options,
  );
}

// ─── Program collection helpers ───────────────────────────────────────────────

function programsCol(userId: string) {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firestore is not configured.");
  return collection(db, "clinics", userId, "programs");
}

function programDoc(userId: string, programId: string) {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firestore is not configured.");
  return doc(db, "clinics", userId, "programs", programId);
}

function toProgram(id: string, data: Record<string, unknown>): ExerciseProgram {
  const rawItems = Array.isArray(data.items)
    ? (data.items as Record<string, unknown>[]).map(
        (item): ProgramExerciseItem => ({
          id: String(item.id ?? ""),
          exerciseId: String(item.exerciseId ?? ""),
          name: String(item.name ?? ""),
          imageUrl: String(item.imageUrl ?? ""),
          bodyArea: String(item.bodyArea ?? ""),
          equipment: String(item.equipment ?? ""),
          instructions: Array.isArray(item.instructions)
            ? (item.instructions as string[])
            : [],
          sets: String(item.sets ?? ""),
          reps: String(item.reps ?? ""),
          frequency: String(item.frequency ?? ""),
          notes: String(item.notes ?? ""),
          attachments: Array.isArray(item.attachments)
            ? (item.attachments as Record<string, unknown>[]).map((a) => ({
                id: String(a.id ?? ""),
                label: String(a.label ?? ""),
                url: String(a.url ?? ""),
                type: (a.type as "video" | "website" | "other") ?? "other",
                clinicianApproved: Boolean(a.clinicianApproved ?? false),
              }))
            : undefined,
          order: Number(item.order ?? 0),
          section: item.section ? String(item.section) : undefined,
        }),
      )
    : [];

  const rawMeta = data.metadata as Record<string, unknown> | undefined;
  const metadata: ProgramMetadata | undefined = rawMeta
    ? {
        clientInitials: rawMeta.clientInitials ? String(rawMeta.clientInitials) : undefined,
        focus: rawMeta.focus ? String(rawMeta.focus) : undefined,
        phase: rawMeta.phase ? String(rawMeta.phase) : undefined,
        notes: rawMeta.notes ? String(rawMeta.notes) : undefined,
      }
    : undefined;

  return {
    id,
    title: String(data.title ?? ""),
    patientLabel: data.patientLabel ? String(data.patientLabel) : undefined,
    metadata,
    items: rawItems,
    status: (data.status as ProgramStatus) ?? "draft",
    pdfStyle: data.pdfStyle ? (data.pdfStyle as PdfStyle) : undefined,
    shareEnabled: Boolean(data.shareEnabled ?? false),
    shareToken: data.shareToken ? String(data.shareToken) : undefined,
    shareExpiresAt: data.shareExpiresAt ? toDate(data.shareExpiresAt) : undefined,
    exportedAt: data.exportedAt ? toDate(data.exportedAt) : undefined,
    reviewedAt: data.reviewedAt ? toDate(data.reviewedAt) : undefined,
    createdBy: String(data.createdBy ?? ""),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

// ─── Program CRUD ─────────────────────────────────────────────────────────────

export async function createProgram(
  userId: string,
  input: Pick<ExerciseProgram, "title" | "patientLabel"> & { pdfStyle?: PdfStyle },
): Promise<ExerciseProgram> {
  const col = programsCol(userId);
  const data: Record<string, unknown> = {
    title: input.title,
    patientLabel: input.patientLabel ?? null,
    items: [],
    status: "draft" as ProgramStatus,
    shareEnabled: false,
    createdBy: userId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (input.pdfStyle) data.pdfStyle = input.pdfStyle;
  const ref = await addDoc(col, data);
  const now = new Date();
  return {
    id: ref.id,
    title: input.title,
    patientLabel: input.patientLabel,
    items: [],
    status: "draft",
    pdfStyle: input.pdfStyle,
    shareEnabled: false,
    createdBy: userId,
    createdAt: now,
    updatedAt: now,
  };
}

export async function getProgram(
  userId: string,
  programId: string,
): Promise<ExerciseProgram | null> {
  const snap = await getDoc(programDoc(userId, programId));
  if (!snap.exists()) return null;
  return toProgram(snap.id, snap.data() as Record<string, unknown>);
}

export async function updateProgram(
  userId: string,
  programId: string,
  updates: Partial<Omit<ExerciseProgram, "id" | "createdAt" | "createdBy">>,
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firestore is not configured.");
  if (updates.items && updates.items.length > ABSOLUTE_MAX_EXERCISES_PER_PROGRAM) {
    throw new Error(
      `Each program can include at most ${ABSOLUTE_MAX_EXERCISES_PER_PROGRAM} exercises.`,
    );
  }
  const clean = Object.fromEntries(
    Object.entries({ ...updates, updatedAt: serverTimestamp() }).filter(
      ([, v]) => v !== undefined,
    ),
  );
  await updateDoc(programDoc(userId, programId), clean);
}

export async function deleteProgram(
  userId: string,
  programId: string,
): Promise<void> {
  await deleteDoc(programDoc(userId, programId));
}

export async function listPrograms(userId: string): Promise<ExerciseProgram[]> {
  const col = programsCol(userId);
  const q = query(col, orderBy("updatedAt", "desc"), limit(100));
  const snap = await getDocs(q);
  return snap.docs.map((d) => toProgram(d.id, d.data() as Record<string, unknown>));
}

export async function addExerciseToProgram(
  userId: string,
  programId: string,
  item: ProgramExerciseItem,
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firestore is not configured.");
  const program = await getProgram(userId, programId);
  if (!program) throw new Error("Program not found.");
  assertCanAddExerciseToProgram(program.items.length, ABSOLUTE_MAX_EXERCISES_PER_PROGRAM);
  await updateDoc(programDoc(userId, programId), {
    items: arrayUnion(item),
    updatedAt: serverTimestamp(),
  });
}

export async function removeExerciseFromProgram(
  userId: string,
  programId: string,
  item: ProgramExerciseItem,
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firestore is not configured.");
  await updateDoc(programDoc(userId, programId), {
    items: arrayRemove(item),
    updatedAt: serverTimestamp(),
  });
}

export async function reorderProgramItems(
  userId: string,
  programId: string,
  orderedItems: ProgramExerciseItem[],
): Promise<void> {
  await updateProgram(userId, programId, { items: orderedItems });
}

export async function updateProgramItem(
  userId: string,
  programId: string,
  itemId: string,
  updates: Partial<Omit<ProgramExerciseItem, "id" | "exerciseId">>,
): Promise<void> {
  const program = await getProgram(userId, programId);
  if (!program) throw new Error("Program not found.");
  const updatedItems = program.items.map((item) =>
    item.id === itemId ? { ...item, ...updates } : item,
  );
  await updateProgram(userId, programId, { items: updatedItems });
}

// ─── Daily usage tracking ─────────────────────────────────────────────────────

function dailyUsageDoc(userId: string) {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firestore is not configured.");
  return doc(db, "clinics", userId, "usage", "daily");
}

export async function getDailyGenerationCount(userId: string): Promise<{ count: number; dateKey: string }> {
  const dateKey = new Date().toISOString().slice(0, 10);
  const snap = await getDoc(dailyUsageDoc(userId));
  if (!snap.exists()) return { count: 0, dateKey };
  const d = snap.data() as Record<string, unknown>;
  if (String(d.dateKey ?? "") !== dateKey) return { count: 0, dateKey };
  return { count: Number(d.generationCount ?? 0), dateKey };
}

// ─── Program share helpers ────────────────────────────────────────────────────

function shareTokenDoc(token: string) {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firestore is not configured.");
  return doc(db, "programShares", token);
}

export async function createProgramShare(
  userId: string,
  programId: string,
  shareToken: string,
  expiresAt?: Date,
  programTitle?: string,
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firestore is not configured.");
  await setDoc(shareTokenDoc(shareToken), {
    token: shareToken,
    clinicUserId: userId,
    programId,
    enabled: true,
    expiresAt: expiresAt ?? null,
    createdAt: serverTimestamp(),
  });
  await updateProgram(userId, programId, {
    shareEnabled: true,
    shareToken,
    shareExpiresAt: expiresAt,
    status: "shared",
  });
  if (programTitle) {
    void logDashboardActivity(userId, { kind: "program_shared", label: programTitle });
  }
}

export async function disableProgramShare(
  userId: string,
  programId: string,
  shareToken: string,
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firestore is not configured.");
  await updateDoc(shareTokenDoc(shareToken), { enabled: false });
  await updateProgram(userId, programId, {
    shareEnabled: false,
    status: "approved",
  });
}

export async function extendProgramShare(
  userId: string,
  programId: string,
  shareToken: string,
  expiresAt: Date,
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firestore is not configured.");
  await updateDoc(shareTokenDoc(shareToken), { expiresAt, enabled: true });
  await updateProgram(userId, programId, { shareExpiresAt: expiresAt, shareEnabled: true });
}

export async function markProgramReviewed(
  userId: string,
  programId: string,
): Promise<void> {
  await updateProgram(userId, programId, {
    status: "approved" as ProgramStatus,
    reviewedAt: new Date(),
  });
}

export async function createProgramShareWithDefaults(
  userId: string,
  programId: string,
  shareToken: string,
  clinicSettings: ClinicSettings,
  programTitle?: string,
  expiresAtOverride?: Date,
): Promise<void> {
  const expiresAt =
    expiresAtOverride ?? computeShareExpiresAt(clinicSettings);
  await createProgramShare(userId, programId, shareToken, expiresAt, programTitle);
}

// ─── Program templates ────────────────────────────────────────────────────────

function programTemplatesCol(userId: string) {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firestore is not configured.");
  return collection(db, "clinics", userId, "programTemplates");
}

function toProgramTemplate(id: string, data: Record<string, unknown>): ProgramTemplate {
  const rawItems = Array.isArray(data.items) ? (data.items as ProgramExerciseItem[]) : [];
  return {
    id,
    name: String(data.name ?? ""),
    description: data.description ? String(data.description) : undefined,
    pdfStyle: data.pdfStyle ? (data.pdfStyle as PdfStyle) : undefined,
    items: rawItems,
    tags: Array.isArray(data.tags) ? (data.tags as string[]) : undefined,
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

export async function listProgramTemplates(userId: string): Promise<ProgramTemplate[]> {
  const q = query(programTemplatesCol(userId), orderBy("updatedAt", "desc"), limit(50));
  const snap = await getDocs(q);
  return snap.docs.map((d) => toProgramTemplate(d.id, d.data() as Record<string, unknown>));
}

export async function createProgramTemplateFromProgram(
  userId: string,
  program: ExerciseProgram,
  templateName: string,
): Promise<ProgramTemplate> {
  const items = program.items.map((item, index) => ({
    ...item,
    id: crypto.randomUUID(),
    order: index,
  }));
  const data: Record<string, unknown> = {
    name: templateName.trim() || program.title,
    pdfStyle: program.pdfStyle ?? null,
    items,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  const ref = await addDoc(programTemplatesCol(userId), data);
  const now = new Date();
  return {
    id: ref.id,
    name: String(data.name),
    pdfStyle: program.pdfStyle,
    items,
    createdAt: now,
    updatedAt: now,
  };
}

export async function createProgramFromTemplate(
  userId: string,
  template: ProgramTemplate,
): Promise<ExerciseProgram> {
  const items = template.items.map((item, index) => ({
    ...item,
    id: crypto.randomUUID(),
    order: index,
  }));
  const program = await createProgram(userId, {
    title: template.name,
    pdfStyle: template.pdfStyle,
  });
  await updateProgram(userId, program.id, { items });
  return { ...program, items };
}

export async function deleteProgramTemplate(
  userId: string,
  templateId: string,
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firestore is not configured.");
  await deleteDoc(doc(db, "clinics", userId, "programTemplates", templateId));
}

// ─── Monthly usage tracking ───────────────────────────────────────────────────

function currentMonthKey(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

function monthlyUsageDoc(userId: string, monthKey: string) {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firestore is not configured.");
  return doc(db, "clinics", userId, "usage", monthKey);
}

export async function getMonthlyGenerationCount(
  userId: string,
): Promise<{ count: number; monthKey: string }> {
  const monthKey = currentMonthKey();
  const snap = await getDoc(monthlyUsageDoc(userId, monthKey));
  if (!snap.exists()) return { count: 0, monthKey };
  return { count: Number((snap.data() as Record<string, unknown>).generationCount ?? 0), monthKey };
}

/** @deprecated Generation counts are incremented server-side in /api/generate-exercise. */
export async function incrementMonthlyPdfExportCount(_userId: string): Promise<void> {
  const { recordPdfExport } = await import("@/lib/usageApi");
  await recordPdfExport();
}

export async function getMonthlyUsage(
  userId: string,
): Promise<{ generationCount: number; pdfExportCount: number; monthKey: string }> {
  const monthKey = currentMonthKey();
  const snap = await getDoc(monthlyUsageDoc(userId, monthKey));
  if (!snap.exists()) return { generationCount: 0, pdfExportCount: 0, monthKey };
  const d = snap.data() as Record<string, unknown>;
  return {
    generationCount: Number(d.generationCount ?? 0),
    pdfExportCount: Number(d.pdfExportCount ?? 0),
    monthKey,
  };
}

// ─── Dashboard activity log ───────────────────────────────────────────────────

export type DashboardActivityKind =
  | "exercise_exported"
  | "program_exported"
  | "program_shared"
  | "exercise_generated";

export type DashboardActivity = {
  id: string;
  kind: DashboardActivityKind;
  label: string;
  createdAt: Date;
};

function activityCol(userId: string) {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firestore is not configured.");
  return collection(db, "clinics", userId, "activity");
}

export async function logDashboardActivity(
  userId: string,
  entry: { kind: DashboardActivityKind; label: string },
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  await addDoc(activityCol(userId), { ...entry, createdAt: serverTimestamp() });
}

export async function listDashboardActivity(
  userId: string,
  maxItems = 5,
): Promise<DashboardActivity[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  const q = query(activityCol(userId), orderBy("createdAt", "desc"), limit(maxItems));
  const snap = await getDocs(q);
  return snap.docs.map((d) => {
    const data = d.data() as Record<string, unknown>;
    return {
      id: d.id,
      kind: data.kind as DashboardActivityKind,
      label: String(data.label ?? ""),
      createdAt: toDate(data.createdAt),
    };
  });
}

export async function listRecentGenerationAttempts(
  userId: string,
  maxItems = 5,
): Promise<DashboardActivity[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  const col = collection(db, "clinics", userId, "generationAttempts");
  const q = query(col, where("allowed", "==", true), orderBy("createdAt", "desc"), limit(maxItems));
  const snap = await getDocs(q);
  return snap.docs.map((d) => {
    const data = d.data() as Record<string, unknown>;
    return {
      id: d.id,
      kind: "exercise_generated" as DashboardActivityKind,
      label: String(data.exerciseName ?? ""),
      createdAt: toDate(data.createdAt),
    };
  });
}

// ─── Tier config (Firestore overrides) ───────────────────────────────────────

/**
 * Reads the /config/tiers document from Firestore and resolves limits for
 * the given tier, falling back to code defaults for any missing fields.
 */
export async function getTierLimits(tier: UserTier): Promise<TierLimits> {
  const db = getFirebaseDb();
  if (!db) return DEFAULT_TIER_LIMITS[tier];
  try {
    const snap = await getDoc(doc(db, "config", "tiers"));
    if (!snap.exists()) return DEFAULT_TIER_LIMITS[tier];
    const data = snap.data() as Record<string, unknown>;
    const overrides = data[tier] as Partial<TierLimits> | undefined;
    return resolveTierLimits(tier, overrides);
  } catch {
    return DEFAULT_TIER_LIMITS[tier];
  }
}

/** Reads the full /config/tiers document (all tiers). Used by admin UI. */
export async function getAllTierLimits(): Promise<Record<UserTier, TierLimits>> {
  const db = getFirebaseDb();
  const tiers = ["free", "starter", "pro", "clinic"] as UserTier[];
  const result = {} as Record<UserTier, TierLimits>;

  if (!db) {
    for (const t of tiers) result[t] = DEFAULT_TIER_LIMITS[t];
    return result;
  }

  try {
    const snap = await getDoc(doc(db, "config", "tiers"));
    const data = snap.exists() ? (snap.data() as Record<string, unknown>) : {};
    for (const t of tiers) {
      result[t] = resolveTierLimits(t, data[t] as Partial<TierLimits> | undefined);
    }
  } catch {
    for (const t of tiers) result[t] = DEFAULT_TIER_LIMITS[t];
  }
  return result;
}
