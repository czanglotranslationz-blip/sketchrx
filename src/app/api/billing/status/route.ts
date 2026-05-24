import { NextResponse } from "next/server";
import { extractIdToken, requireVerifiedUid } from "@/lib/apiAuth";
import { getAdminDb } from "@/lib/firebase-admin";
import { getEffectiveTierLimitsForUser } from "@/lib/effectiveLimits";
import type { BillingInfo } from "@/types/user";

export async function GET(req: Request) {
  const auth = await requireVerifiedUid(extractIdToken(req));
  if (auth instanceof NextResponse) return auth;

  const db = getAdminDb();
  if (!db) {
    return NextResponse.json({ error: "Server not configured." }, { status: 503 });
  }

  const snap = await db.doc(`clinics/${auth.uid}`).get();
  const data = (snap.data() ?? {}) as Record<string, unknown>;
  const billing = (data.billing as BillingInfo | undefined) ?? null;
  const effective = await getEffectiveTierLimitsForUser(auth.uid);

  return NextResponse.json({
    tier: effective.tier,
    billing,
    limits: effective.limits,
  });
}
