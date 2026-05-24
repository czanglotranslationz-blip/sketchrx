import { NextResponse } from "next/server";
import { requireAdminFromRequest } from "@/lib/apiAuth";
import {
  adminClearUserTierOverrides,
  adminSetUserTierOverrides,
} from "@/lib/adminUserSupport";
import { getEffectiveTierLimitsForUser } from "@/lib/effectiveLimits";
import type { TierLimits } from "@/types/user";

type RouteContext = { params: Promise<{ uid: string }> };

export async function PATCH(req: Request, context: RouteContext) {
  const admin = await requireAdminFromRequest(req);
  if (admin instanceof NextResponse) return admin;

  const { uid } = await context.params;
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (body.clear === true) {
    try {
      await adminClearUserTierOverrides(uid);
      const effective = await getEffectiveTierLimitsForUser(uid);
      return NextResponse.json({ ok: true, effective });
    } catch (e) {
      const message = e instanceof Error ? e.message : "Clear failed.";
      return NextResponse.json({ error: message }, { status: 400 });
    }
  }

  const overrides: Partial<TierLimits> & { reason?: string; expiresAt?: string } = {};
  if (typeof body.generationLimit === "number") overrides.generationLimit = body.generationLimit;
  if (typeof body.programLimit === "number") overrides.programLimit = body.programLimit;
  if (typeof body.shareLinksEnabled === "boolean") {
    overrides.shareLinksEnabled = body.shareLinksEnabled;
  }
  if (typeof body.maxExercisesPerProgram === "number") {
    overrides.maxExercisesPerProgram = body.maxExercisesPerProgram;
  }
  if (body.reason) overrides.reason = String(body.reason);
  if (body.expiresAt) overrides.expiresAt = String(body.expiresAt);

  const hasField =
    overrides.generationLimit !== undefined ||
    overrides.programLimit !== undefined ||
    overrides.shareLinksEnabled !== undefined ||
    overrides.maxExercisesPerProgram !== undefined;

  if (!hasField) {
    return NextResponse.json({ error: "No override fields provided." }, { status: 400 });
  }

  try {
    await adminSetUserTierOverrides(uid, overrides, admin.email);
    const effective = await getEffectiveTierLimitsForUser(uid);
    return NextResponse.json({ ok: true, effective });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Override failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(req: Request, context: RouteContext) {
  const admin = await requireAdminFromRequest(req);
  if (admin instanceof NextResponse) return admin;

  const { uid } = await context.params;
  try {
    await adminClearUserTierOverrides(uid);
    const effective = await getEffectiveTierLimitsForUser(uid);
    return NextResponse.json({ ok: true, effective });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Clear failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
