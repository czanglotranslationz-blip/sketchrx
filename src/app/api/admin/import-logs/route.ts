import { NextResponse } from "next/server";
import { requireAdminFromRequest } from "@/lib/apiAuth";
import { adminListImportLogs } from "@/lib/admin/importLogsAdmin";

export async function GET(req: Request) {
  const admin = await requireAdminFromRequest(req);
  if (admin instanceof NextResponse) return admin;

  const url = new URL(req.url);
  const limitRaw = url.searchParams.get("limit");
  const limit = limitRaw ? Math.min(parseInt(limitRaw, 10) || 50, 100) : 50;

  try {
    const logs = await adminListImportLogs(limit);
    return NextResponse.json({ logs });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed to load import logs.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
