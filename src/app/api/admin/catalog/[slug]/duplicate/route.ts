import { NextResponse } from "next/server";
import { requireAdminFromRequest } from "@/lib/apiAuth";
import { adminDuplicateSharedExercise } from "@/lib/admin/catalogAdmin";

type RouteContext = { params: Promise<{ slug: string }> };

export async function POST(req: Request, context: RouteContext) {
  const admin = await requireAdminFromRequest(req);
  if (admin instanceof NextResponse) return admin;

  const { slug } = await context.params;
  try {
    const exercise = await adminDuplicateSharedExercise(slug, admin.uid);
    return NextResponse.json({ exercise }, { status: 201 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Duplicate failed.";
    const status = message.includes("not found") ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
