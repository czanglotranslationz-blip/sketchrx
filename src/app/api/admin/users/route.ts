import { NextResponse } from "next/server";
import { requireAdminFromRequest } from "@/lib/apiAuth";
import { fetchAdminUserSnapshot, resolveTargetUid } from "@/lib/adminUsers";

export async function GET(req: Request) {
  const admin = await requireAdminFromRequest(req);
  if (admin instanceof NextResponse) return admin;

  const url = new URL(req.url);
  const email = url.searchParams.get("email") ?? undefined;
  const uid = url.searchParams.get("uid") ?? undefined;

  const resolved = await resolveTargetUid({ email, uid });
  if ("error" in resolved) {
    return NextResponse.json({ error: resolved.error }, { status: resolved.status });
  }

  try {
    const snapshot = await fetchAdminUserSnapshot(resolved.uid);
    return NextResponse.json({ user: snapshot });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Lookup failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
