import { NextResponse } from "next/server";
import { requireAdminFromRequest } from "@/lib/apiAuth";
import { appendUserTierAudit } from "@/lib/admin/tierAudit";
import { parseUserTier } from "@/lib/adminUsers";
import { getAdminDb } from "@/lib/firebase-admin";
import { TIER_ORDER } from "@/lib/tiers";
import type { UserTier } from "@/types/user";

type RouteContext = { params: Promise<{ uid: string }> };

export async function POST(req: Request, context: RouteContext) {
  const admin = await requireAdminFromRequest(req);
  if (admin instanceof NextResponse) return admin;

  const { uid } = await context.params;
  let body: { tier?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const tier = parseUserTier(body.tier);
  if (!TIER_ORDER.includes(tier as UserTier)) {
    return NextResponse.json({ error: "Invalid tier." }, { status: 400 });
  }

  const db = getAdminDb();
  if (!db) {
    return NextResponse.json({ error: "Firestore Admin SDK not configured." }, { status: 503 });
  }

  const ref = db.doc(`clinics/${uid}`);
  const snap = await ref.get();
  const previousTier = snap.exists
    ? parseUserTier((snap.data() as Record<string, unknown>).tier)
    : ("free" as UserTier);

  if (!snap.exists) {
    await ref.set({ tier, updatedAt: new Date() }, { merge: true });
  } else {
    await ref.update({
      tier,
      updatedAt: new Date(),
      "billing.adminOverride": true,
    });
  }

  await appendUserTierAudit(uid, previousTier, tier, admin);

  return NextResponse.json({ ok: true, uid, tier });
}
