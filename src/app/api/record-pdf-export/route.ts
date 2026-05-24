import { NextResponse } from "next/server";
import { requireVerifiedUid, verifyAppCheckFromRequest } from "@/lib/apiAuth";
import { adminIncrementMonthlyPdfExportCount } from "@/lib/firebase-admin";

/**
 * POST /api/record-pdf-export
 *
 * Increments the caller's monthly PDF export counter (Admin SDK only).
 * Body: { idToken: string }
 */
export async function POST(req: Request) {
  let body: { idToken?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const appCheckBlock = await verifyAppCheckFromRequest(req);
  if (appCheckBlock) return appCheckBlock;

  const auth = await requireVerifiedUid(body.idToken);
  if (auth instanceof NextResponse) return auth;

  await adminIncrementMonthlyPdfExportCount(auth.uid);

  return NextResponse.json({ ok: true });
}
