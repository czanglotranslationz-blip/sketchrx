import { NextResponse } from "next/server";
import { requireAdminFromRequest } from "@/lib/apiAuth";
import { adminListSharedExercises } from "@/lib/admin/catalogAdmin";
import type { BodyArea, Equipment, ExerciseStatus } from "@/types/exercise";

export async function GET(req: Request) {
  const admin = await requireAdminFromRequest(req);
  if (admin instanceof NextResponse) return admin;

  const url = new URL(req.url);
  const q = url.searchParams.get("q") ?? undefined;
  const status = url.searchParams.get("status") as ExerciseStatus | undefined;
  const bodyArea = url.searchParams.get("bodyArea") as BodyArea | undefined;
  const equipment = url.searchParams.get("equipment") as Equipment | undefined;
  const tag = url.searchParams.get("tag") ?? undefined;
  const cursor = url.searchParams.get("cursor") ?? undefined;
  const limitRaw = url.searchParams.get("limit");
  const limit = limitRaw ? parseInt(limitRaw, 10) : undefined;
  const excludeArchived = url.searchParams.get("excludeArchived") !== "false";

  try {
    const result = await adminListSharedExercises({
      q,
      status: status || undefined,
      bodyArea: bodyArea || undefined,
      equipment: equipment || undefined,
      tag: tag || undefined,
      excludeArchived,
      cursor,
      limit,
    });
    return NextResponse.json(result);
  } catch (e) {
    const message = e instanceof Error ? e.message : "List failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
