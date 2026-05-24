import { NextResponse } from "next/server";
import { extractIdToken, requireVerifiedUid } from "@/lib/apiAuth";
import { createCheckoutSession, isStripeConfigured } from "@/lib/billing/stripe";
import { TIER_ORDER } from "@/lib/tiers";
import type { UserTier } from "@/types/user";

export async function POST(req: Request) {
  if (!isStripeConfigured()) {
    return NextResponse.json({ error: "Billing is not configured." }, { status: 503 });
  }

  const auth = await requireVerifiedUid(extractIdToken(req));
  if (auth instanceof NextResponse) return auth;

  let body: { targetTier?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const targetTier = body.targetTier as UserTier;
  if (!targetTier || !TIER_ORDER.includes(targetTier) || targetTier === "free") {
    return NextResponse.json({ error: "Invalid target tier." }, { status: 400 });
  }

  const origin = new URL(req.url).origin;
  const email = auth.decoded.email ?? "";

  try {
    const url = await createCheckoutSession({
      uid: auth.uid,
      email,
      targetTier,
      successUrl: `${origin}/settings?billing=success`,
      cancelUrl: `${origin}/settings?billing=cancel`,
    });
    return NextResponse.json({ url });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Checkout failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
