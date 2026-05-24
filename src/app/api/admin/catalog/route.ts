import { NextResponse } from "next/server";
import { requireAdminFromRequest } from "@/lib/apiAuth";
import {
  adminCreateSharedExercise,
  CatalogSlugConflictError,
  type CatalogCreateInput,
} from "@/lib/admin/catalogAdmin";
import type { BodyArea, Equipment, ExerciseStatus } from "@/types/exercise";

export async function POST(req: Request) {
  const admin = await requireAdminFromRequest(req);
  if (admin instanceof NextResponse) return admin;

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const input: CatalogCreateInput = {
    name: String(body.name ?? ""),
    slug: body.slug ? String(body.slug) : undefined,
    bodyArea: body.bodyArea as BodyArea | undefined,
    equipment: body.equipment as Equipment | undefined,
    instructions: Array.isArray(body.instructions)
      ? body.instructions.map(String)
      : undefined,
    keyPoints: Array.isArray(body.keyPoints) ? body.keyPoints.map(String) : undefined,
    sets: body.sets ? String(body.sets) : undefined,
    reps: body.reps ? String(body.reps) : undefined,
    frequency: body.frequency ? String(body.frequency) : undefined,
    notes: body.notes ? String(body.notes) : undefined,
    tags: Array.isArray(body.tags) ? body.tags.map(String) : undefined,
    folder: body.folder ? String(body.folder) : undefined,
    status: body.status as ExerciseStatus | undefined,
    approved: typeof body.approved === "boolean" ? body.approved : undefined,
    imageUrl: body.imageUrl ? String(body.imageUrl) : undefined,
    createdBy: admin.uid,
  };

  try {
    const exercise = await adminCreateSharedExercise(input);
    return NextResponse.json({ exercise }, { status: 201 });
  } catch (e) {
    if (e instanceof CatalogSlugConflictError) {
      return NextResponse.json(
        { error: e.message, slug: e.slug, code: "slug_conflict" },
        { status: 409 },
      );
    }
    const message = e instanceof Error ? e.message : "Create failed.";
    const status = message.includes("required") ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
