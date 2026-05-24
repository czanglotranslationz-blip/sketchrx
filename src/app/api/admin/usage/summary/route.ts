import { NextResponse } from "next/server";
import { requireAdminFromRequest } from "@/lib/apiAuth";
import { fetchUsageSummary } from "@/lib/admin/usageSummary";

export async function GET(req: Request) {
  const admin = await requireAdminFromRequest(req);
  if (admin instanceof NextResponse) return admin;

  const url = new URL(req.url);
  const cursor = url.searchParams.get("cursor") ?? undefined;
  const limitRaw = url.searchParams.get("limit");
  const limit = limitRaw ? parseInt(limitRaw, 10) : undefined;

  try {
    const result = await fetchUsageSummary({ cursor, limit });
    return NextResponse.json(result);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Summary failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
