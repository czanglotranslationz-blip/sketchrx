import { NextResponse } from "next/server";
import { requireAdminFromRequest } from "@/lib/apiAuth";
import { resolveTargetUid } from "@/lib/adminUsers";
import { getAdminAuth } from "@/lib/firebase-admin";

/**
 * POST /api/admin/users/set-disabled
 * Body: { idToken, email?, uid?, disabled: boolean }
 */
export async function POST(req: Request) {
  let body: { idToken?: string; email?: string; uid?: string; disabled?: boolean };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const admin = await requireAdminFromRequest(req, body.idToken);
  if (admin instanceof NextResponse) return admin;
  void admin;

  if (typeof body.disabled !== "boolean") {
    return NextResponse.json({ error: "disabled boolean is required." }, { status: 400 });
  }

  const resolved = await resolveTargetUid({ email: body.email, uid: body.uid });
  if ("error" in resolved) {
    return NextResponse.json({ error: resolved.error }, { status: resolved.status });
  }

  const auth = getAdminAuth();
  if (!auth) {
    return NextResponse.json({ error: "Firebase Admin Auth is not configured." }, { status: 503 });
  }

  await auth.updateUser(resolved.uid, { disabled: body.disabled });

  return NextResponse.json({ ok: true, uid: resolved.uid, disabled: body.disabled });
}
