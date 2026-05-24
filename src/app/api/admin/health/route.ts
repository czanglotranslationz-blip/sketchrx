import { NextResponse } from "next/server";
import { requireAdminFromRequest } from "@/lib/apiAuth";
import { runAdminHealthChecks } from "@/lib/admin/healthChecks";

export async function GET(req: Request) {
  const admin = await requireAdminFromRequest(req);
  if (admin instanceof NextResponse) return admin;

  try {
    const result = await runAdminHealthChecks();
    const allOk = result.checks.every((c) => c.ok);
    return NextResponse.json({ ...result, allOk });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Health check failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
