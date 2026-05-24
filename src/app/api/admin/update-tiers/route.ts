import { NextResponse } from "next/server";
import { extractIdToken, requireAdminCaller } from "@/lib/apiAuth";
import {
  appendGlobalTierAudit,
  readCurrentTierConfig,
} from "@/lib/admin/tierAudit";
import { getAdminDb } from "@/lib/firebase-admin";
import { DEFAULT_TIER_LIMITS, TIER_ORDER } from "@/lib/tiers";
import type { UserTier, TierLimits } from "@/types/user";

/**
 * POST /api/admin/update-tiers
 *
 * Writes tier limit overrides to /config/tiers in Firestore.
 * Body: { idToken: string, tiers: Record<UserTier, TierLimits> }
 */
export async function POST(req: Request) {
  let body: { idToken?: string; tiers?: Record<string, unknown> };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const admin = await requireAdminCaller(extractIdToken(req, body.idToken));
  if (admin instanceof NextResponse) return admin;
  void admin;

  if (!body.tiers || typeof body.tiers !== "object") {
    return NextResponse.json({ error: "tiers payload is required." }, { status: 400 });
  }

  const sanitised: Record<string, TierLimits> = {};
  for (const tier of TIER_ORDER) {
    const raw = body.tiers[tier] as Partial<TierLimits> | undefined;
    if (!raw) {
      sanitised[tier] = DEFAULT_TIER_LIMITS[tier as UserTier];
      continue;
    }
    sanitised[tier] = {
      generationLimit:
        typeof raw.generationLimit === "number"
          ? raw.generationLimit
          : DEFAULT_TIER_LIMITS[tier as UserTier].generationLimit,
      programLimit:
        typeof raw.programLimit === "number"
          ? raw.programLimit
          : DEFAULT_TIER_LIMITS[tier as UserTier].programLimit,
      shareLinksEnabled:
        typeof raw.shareLinksEnabled === "boolean"
          ? raw.shareLinksEnabled
          : DEFAULT_TIER_LIMITS[tier as UserTier].shareLinksEnabled,
      maxExercisesPerProgram:
        typeof raw.maxExercisesPerProgram === "number"
          ? raw.maxExercisesPerProgram
          : DEFAULT_TIER_LIMITS[tier as UserTier].maxExercisesPerProgram,
    };
  }

  const db = getAdminDb();
  if (!db) {
    return NextResponse.json({ error: "Firestore Admin SDK not configured." }, { status: 503 });
  }

  const previous = await readCurrentTierConfig();
  await db.doc("config/tiers").set(sanitised, { merge: false });
  await appendGlobalTierAudit(previous, sanitised as Record<UserTier, TierLimits>, admin);

  return NextResponse.json({ ok: true });
}
