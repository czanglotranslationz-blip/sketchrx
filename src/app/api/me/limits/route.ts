import { NextResponse } from "next/server";
import { extractIdToken, requireVerifiedUid } from "@/lib/apiAuth";
import { getEffectiveTierLimitsForUser } from "@/lib/effectiveLimits";
import { isDeveloperMode } from "@/lib/developerMode";
import { isUnlimited } from "@/lib/tiers";

/** GET /api/me/limits — effective tier limits and current-month usage for signed-in user. */
export async function GET(req: Request) {
  const auth = await requireVerifiedUid(extractIdToken(req));
  if (auth instanceof NextResponse) return auth;

  try {
    const effective = await getEffectiveTierLimitsForUser(auth.uid);
    const devMode = isDeveloperMode();

    return NextResponse.json({
      tier: effective.tier,
      limits: effective.limits,
      tierOverrides: effective.tierOverrides ?? null,
      usage: effective.usage,
      effectiveGenerationLimit: devMode ? -1 : effective.effectiveGenerationLimit,
      generationsUsed: effective.usage.generationCount,
      pdfExportCount: effective.usage.pdfExportCount,
      generationBonus: effective.usage.generationBonus,
      unlimited: devMode || isUnlimited(effective.effectiveGenerationLimit),
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed to load limits.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
