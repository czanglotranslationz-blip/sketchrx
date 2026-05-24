/**
 * Server-only Admin SDK helpers for sharedExercises catalog management.
 */
import { FieldValue, type Query, type QueryDocumentSnapshot } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase-admin";
import {
  getCanonicalExerciseKey,
  normalizeExerciseName,
} from "@/lib/exerciseMatching";
import { slugifyExerciseName } from "@/lib/import/slugifyExerciseName";
import type { BodyArea, Equipment, Exercise, ExerciseStatus } from "@/types/exercise";

const VALID_STATUSES: ExerciseStatus[] = ["draft", "approved", "archived"];

export class CatalogSlugConflictError extends Error {
  slug: string;
  constructor(slug: string) {
    super(`Exercise slug already exists: ${slug}`);
    this.name = "CatalogSlugConflictError";
    this.slug = slug;
  }
}

export type CatalogCreateInput = {
  name: string;
  slug?: string;
  bodyArea?: BodyArea;
  equipment?: Equipment;
  instructions?: string[];
  keyPoints?: string[];
  sets?: string;
  reps?: string;
  frequency?: string;
  notes?: string;
  tags?: string[];
  folder?: string;
  status?: ExerciseStatus;
  approved?: boolean;
  imageUrl?: string;
  createdBy: string;
};

export function buildNewCatalogDoc(input: CatalogCreateInput, slug: string) {
  const name = input.name.trim();
  const bodyArea = input.bodyArea ?? "General";
  const equipment = input.equipment ?? "None";
  return {
    name,
    normalizedName: normalizeExerciseName(name),
    canonicalKey: getCanonicalExerciseKey({ name, bodyArea, equipment }),
    bodyArea,
    equipment,
    style: "Clean clinical" as const,
    imageUrl: input.imageUrl?.trim() ?? "",
    prompt: "admin:catalog-create",
    instructions: (input.instructions ?? []).map(String).filter((s) => s.trim()),
    ...(input.keyPoints?.length
      ? { keyPoints: input.keyPoints.map(String).filter((s) => s.trim()) }
      : {}),
    sets: input.sets?.trim() ?? "",
    reps: input.reps?.trim() ?? "",
    frequency: input.frequency?.trim() ?? "",
    notes: input.notes?.trim() ?? "",
    ...(input.tags?.length ? { tags: input.tags.filter(Boolean) } : {}),
    ...(input.folder?.trim() ? { folder: input.folder.trim() } : {}),
    status: input.status ?? "approved",
    approved: input.approved ?? true,
    createdBy: input.createdBy,
  };
}

export async function adminCountSharedExercises(): Promise<number> {
  const col = db().collection("sharedExercises");
  const snap = await col.count().get();
  return snap.data().count;
}

async function resolveUniqueSlug(base: string): Promise<string> {
  let candidate = base;
  let n = 2;
  while ((await db().doc(`sharedExercises/${candidate}`).get()).exists) {
    candidate = `${base}-${n}`;
    n += 1;
  }
  return candidate;
}

function db() {
  const adminDb = getAdminDb();
  if (!adminDb) throw new Error("Firestore Admin SDK not configured.");
  return adminDb;
}

function toDate(value: unknown): Date {
  if (value && typeof (value as { toDate?: () => Date }).toDate === "function") {
    return (value as { toDate: () => Date }).toDate();
  }
  if (value instanceof Date) return value;
  return new Date(0);
}

export type CatalogExerciseJson = Omit<Exercise, "createdAt" | "updatedAt"> & {
  createdAt: string;
  updatedAt: string;
};

export function serializeCatalogExercise(
  id: string,
  data: Record<string, unknown>,
): CatalogExerciseJson {
  return {
    id,
    name: String(data.name ?? ""),
    normalizedName: String(data.normalizedName ?? ""),
    canonicalKey: data.canonicalKey ? String(data.canonicalKey) : undefined,
    bodyArea: (data.bodyArea as BodyArea) ?? "General",
    equipment: (data.equipment as Equipment) ?? "None",
    style: (data.style as Exercise["style"]) ?? "Nostalgic sketch",
    imageUrl: String(data.imageUrl ?? ""),
    prompt: String(data.prompt ?? ""),
    instructions: Array.isArray(data.instructions)
      ? (data.instructions as unknown[]).map(String)
      : [],
    keyPoints: Array.isArray(data.keyPoints)
      ? (data.keyPoints as unknown[]).map(String)
      : undefined,
    sets: String(data.sets ?? ""),
    reps: String(data.reps ?? ""),
    time: data.time ? String(data.time) : undefined,
    frequency: String(data.frequency ?? ""),
    progressions: Array.isArray(data.progressions)
      ? (data.progressions as unknown[]).map(String)
      : undefined,
    regressions: Array.isArray(data.regressions)
      ? (data.regressions as unknown[]).map(String)
      : undefined,
    notes: String(data.notes ?? ""),
    status: (data.status as ExerciseStatus) ?? "approved",
    approved: Boolean(data.approved ?? true),
    createdBy: String(data.createdBy ?? ""),
    tags: Array.isArray(data.tags) ? (data.tags as unknown[]).map(String) : undefined,
    folder: data.folder ? String(data.folder) : undefined,
    storage: "shared",
    createdAt: toDate(data.createdAt).toISOString(),
    updatedAt: toDate(data.updatedAt).toISOString(),
  };
}

const PATCHABLE_FIELDS = [
  "name",
  "bodyArea",
  "equipment",
  "instructions",
  "keyPoints",
  "sets",
  "reps",
  "frequency",
  "notes",
  "tags",
  "folder",
  "status",
  "approved",
  "imageUrl",
] as const;

export type CatalogPatch = Partial<{
  name: string;
  normalizedName: string;
  canonicalKey: string;
  bodyArea: BodyArea;
  equipment: Equipment;
  instructions: string[];
  keyPoints: string[];
  sets: string;
  reps: string;
  frequency: string;
  notes: string;
  tags: string[];
  folder: string;
  status: ExerciseStatus;
  approved: boolean;
  imageUrl: string;
}>;

export function sanitizeCatalogPatch(raw: Record<string, unknown>): CatalogPatch {
  const patch: CatalogPatch = {};
  for (const key of PATCHABLE_FIELDS) {
    if (!(key in raw)) continue;
    const value = raw[key];
    if (key === "instructions" && Array.isArray(value)) {
      patch.instructions = value.map(String).filter((s) => s.trim());
    } else if (key === "keyPoints" && Array.isArray(value)) {
      patch.keyPoints = value.map(String).filter((s) => s.trim());
    } else if (key === "tags" && Array.isArray(value)) {
      patch.tags = value.map(String).filter(Boolean);
    } else if (key === "approved" && typeof value === "boolean") {
      patch.approved = value;
    } else if (key === "status" && typeof value === "string") {
      if (!VALID_STATUSES.includes(value as ExerciseStatus)) {
        throw new Error(`Invalid status: ${value}`);
      }
      patch.status = value as ExerciseStatus;
    } else if (key === "bodyArea" && typeof value === "string") {
      patch.bodyArea = value as BodyArea;
    } else if (key === "equipment" && typeof value === "string") {
      patch.equipment = value as Equipment;
    } else if (typeof value === "string") {
      (patch as Record<string, string>)[key] = value;
    }
  }
  return patch;
}

/** Recompute dedup fields when identity-related fields change. */
function applyCanonicalFields(
  patch: CatalogPatch,
  existing: Record<string, unknown>,
): CatalogPatch {
  const name = patch.name ?? String(existing.name ?? "");
  const bodyArea = (patch.bodyArea ?? existing.bodyArea ?? "General") as BodyArea;
  const equipment = (patch.equipment ?? existing.equipment ?? "None") as Equipment;

  const identityChanged =
    patch.name !== undefined ||
    patch.bodyArea !== undefined ||
    patch.equipment !== undefined;

  if (!identityChanged) return patch;

  return {
    ...patch,
    normalizedName: normalizeExerciseName(name),
    canonicalKey: getCanonicalExerciseKey({ name, bodyArea, equipment }),
  };
}

export type CatalogListFilters = {
  q?: string;
  status?: ExerciseStatus;
  bodyArea?: BodyArea;
  equipment?: Equipment;
  tag?: string;
  /** When true (default), hide archived unless status=archived is set. */
  excludeArchived?: boolean;
  limit?: number;
  cursor?: string;
};

export type CatalogListResult = {
  items: CatalogExerciseJson[];
  nextCursor: string | null;
  totalInCatalog: number;
  matchCount: number;
};

function applyListFilters(
  docs: QueryDocumentSnapshot[],
  filters: CatalogListFilters,
): QueryDocumentSnapshot[] {
  let result = docs;
  const q = filters.q?.trim().toLowerCase();

  if (q) {
    result = result.filter((d) => {
      const data = d.data();
      const name = String(data.name ?? "").toLowerCase();
      const normalized = String(data.normalizedName ?? "").toLowerCase();
      const id = d.id.toLowerCase();
      const tags = Array.isArray(data.tags)
        ? (data.tags as unknown[]).map(String).join(" ").toLowerCase()
        : "";
      return (
        name.includes(q) ||
        normalized.includes(q) ||
        id.includes(q) ||
        tags.includes(q)
      );
    });
  }

  const excludeArchived = filters.excludeArchived !== false && !filters.status;
  if (excludeArchived) {
    result = result.filter((d) => String(d.data().status ?? "approved") !== "archived");
  }

  if (filters.status) {
    result = result.filter((d) => String(d.data().status ?? "approved") === filters.status);
  }

  if (filters.bodyArea) {
    result = result.filter((d) => String(d.data().bodyArea ?? "") === filters.bodyArea);
  }

  if (filters.equipment) {
    result = result.filter((d) => String(d.data().equipment ?? "") === filters.equipment);
  }

  if (filters.tag) {
    const tag = filters.tag.trim();
    result = result.filter((d) => {
      const data = d.data();
      const tags = Array.isArray(data.tags) ? (data.tags as unknown[]).map(String) : [];
      return tags.includes(tag) || String(data.folder ?? "") === tag;
    });
  }

  return result;
}

export async function adminListSharedExercises(
  filters: CatalogListFilters,
): Promise<CatalogListResult> {
  const limit = Math.min(Math.max(filters.limit ?? 40, 1), 100);
  const col = db().collection("sharedExercises");
  const qRaw = filters.q?.trim();

  let query: Query = col.orderBy("normalizedName");

  if (qRaw) {
    const prefix = normalizeExerciseName(qRaw).toLowerCase();
    if (prefix) {
      query = query.startAt(prefix).endAt(`${prefix}\uf8ff`).limit(400);
    } else {
      query = query.limit(400);
    }
  } else {
    query = query.limit(500);
  }

  if (filters.cursor) {
    const cursorSnap = await col.doc(filters.cursor).get();
    if (cursorSnap.exists) {
      query = query.startAfter(cursorSnap);
    }
  }

  const [snap, totalInCatalog] = await Promise.all([
    query.get(),
    adminCountSharedExercises(),
  ]);

  const filtered = applyListFilters([...snap.docs], filters);
  const matchCount = filtered.length;
  const hasMore = filtered.length > limit;
  const page = hasMore ? filtered.slice(0, limit) : filtered;
  const items = page.map((d) =>
    serializeCatalogExercise(d.id, d.data() as Record<string, unknown>),
  );

  return {
    items,
    nextCursor: hasMore ? page[page.length - 1]?.id ?? null : null,
    totalInCatalog,
    matchCount,
  };
}

export async function adminGetSharedExercise(
  slug: string,
): Promise<CatalogExerciseJson | null> {
  const snap = await db().doc(`sharedExercises/${slug}`).get();
  if (!snap.exists) return null;
  return serializeCatalogExercise(slug, snap.data() as Record<string, unknown>);
}

export async function adminPatchSharedExercise(
  slug: string,
  patch: CatalogPatch,
): Promise<CatalogExerciseJson> {
  if (Object.keys(patch).length === 0) {
    throw new Error("No valid fields to update.");
  }
  const ref = db().doc(`sharedExercises/${slug}`);
  const existing = await ref.get();
  if (!existing.exists) {
    throw new Error("Exercise not found.");
  }

  const existingData = existing.data() as Record<string, unknown>;
  const merged = applyCanonicalFields(patch, existingData);

  await ref.set(
    { ...merged, updatedAt: FieldValue.serverTimestamp() },
    { merge: true },
  );

  const updated = await adminGetSharedExercise(slug);
  if (!updated) throw new Error("Exercise not found after update.");
  return updated;
}

export async function adminArchiveSharedExercise(slug: string): Promise<CatalogExerciseJson> {
  return adminPatchSharedExercise(slug, { status: "archived", approved: false });
}

export async function adminRestoreSharedExercise(slug: string): Promise<CatalogExerciseJson> {
  return adminPatchSharedExercise(slug, { status: "approved", approved: true });
}

export async function adminCreateSharedExercise(
  input: CatalogCreateInput,
): Promise<CatalogExerciseJson> {
  const name = input.name?.trim();
  if (!name) throw new Error("Exercise name is required.");

  const slug = (input.slug?.trim() || slugifyExerciseName(name)).toLowerCase();
  if (!slug) throw new Error("Could not derive a valid slug from the exercise name.");

  const ref = db().doc(`sharedExercises/${slug}`);
  if ((await ref.get()).exists) {
    throw new CatalogSlugConflictError(slug);
  }

  const payload = buildNewCatalogDoc(input, slug);
  await ref.set({
    ...payload,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });

  const created = await adminGetSharedExercise(slug);
  if (!created) throw new Error("Exercise not found after create.");
  return created;
}

export async function adminDuplicateSharedExercise(
  sourceSlug: string,
  createdBy: string,
): Promise<CatalogExerciseJson> {
  const source = await adminGetSharedExercise(sourceSlug);
  if (!source) throw new Error("Exercise not found.");

  const baseSlug = `${sourceSlug}-copy`;
  const newSlug = await resolveUniqueSlug(baseSlug);
  const newName = `${source.name} (copy)`;

  const ref = db().doc(`sharedExercises/${newSlug}`);
  const payload = {
    name: newName,
    normalizedName: normalizeExerciseName(newName),
    canonicalKey: getCanonicalExerciseKey({
      name: newName,
      bodyArea: source.bodyArea,
      equipment: source.equipment,
    }),
    bodyArea: source.bodyArea,
    equipment: source.equipment,
    style: source.style,
    imageUrl: source.imageUrl,
    prompt: `admin:duplicate-of:${sourceSlug}`,
    instructions: source.instructions,
    ...(source.keyPoints?.length ? { keyPoints: source.keyPoints } : {}),
    sets: source.sets,
    reps: source.reps,
    ...(source.time ? { time: source.time } : {}),
    frequency: source.frequency,
    notes: source.notes,
    ...(source.tags?.length ? { tags: source.tags } : {}),
    ...(source.folder ? { folder: source.folder } : {}),
    status: "draft" as const,
    approved: false,
    createdBy,
  };

  await ref.set({
    ...payload,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });

  const dup = await adminGetSharedExercise(newSlug);
  if (!dup) throw new Error("Duplicate not found after create.");
  return dup;
}

export async function adminDeleteSharedExercise(slug: string): Promise<void> {
  const ref = db().doc(`sharedExercises/${slug}`);
  const snap = await ref.get();
  if (!snap.exists) throw new Error("Exercise not found.");
  await ref.delete();
}
