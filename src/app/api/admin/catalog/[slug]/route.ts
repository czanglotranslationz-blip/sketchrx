import { NextResponse } from "next/server";
import { requireAdminFromRequest } from "@/lib/apiAuth";
import {
  adminGetSharedExercise,
  adminPatchSharedExercise,
  adminDeleteSharedExercise,
  sanitizeCatalogPatch,
} from "@/lib/admin/catalogAdmin";

type RouteContext = { params: Promise<{ slug: string }> };

export async function GET(req: Request, context: RouteContext) {
  const admin = await requireAdminFromRequest(req);
  if (admin instanceof NextResponse) return admin;

  const { slug } = await context.params;
  try {
    const exercise = await adminGetSharedExercise(slug);
    if (!exercise) {
      return NextResponse.json({ error: "Exercise not found." }, { status: 404 });
    }
    return NextResponse.json({ exercise });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Load failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(req: Request, context: RouteContext) {
  const admin = await requireAdminFromRequest(req);
  if (admin instanceof NextResponse) return admin;

  const { slug } = await context.params;
  let body: { patch?: Record<string, unknown> };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!body.patch || typeof body.patch !== "object") {
    return NextResponse.json({ error: "patch object is required." }, { status: 400 });
  }

  try {
    const exercise = await adminPatchSharedExercise(slug, sanitizeCatalogPatch(body.patch));
    return NextResponse.json({ exercise });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Update failed.";
    const status = message.includes("not found")
      ? 404
      : message.includes("Invalid status")
        ? 400
        : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(req: Request, context: RouteContext) {
  const admin = await requireAdminFromRequest(req);
  if (admin instanceof NextResponse) return admin;

  const { slug } = await context.params;
  try {
    await adminDeleteSharedExercise(slug);
    return NextResponse.json({ ok: true, slug });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Delete failed.";
    const status = message.includes("not found") ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
