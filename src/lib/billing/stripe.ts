/**
 * Stripe billing (test mode) — server only.
 */
import Stripe from "stripe";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase-admin";
import type { BillingInfo, UserTier } from "@/types/user";
import { TIER_ORDER } from "@/lib/tiers";

function stripeClient(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) return null;
  return new Stripe(key);
}

export function tierFromPriceId(priceId: string): UserTier | null {
  const map: Record<string, UserTier | undefined> = {
    [process.env.STRIPE_PRICE_STARTER ?? ""]: "starter",
    [process.env.STRIPE_PRICE_PRO ?? ""]: "pro",
    [process.env.STRIPE_PRICE_CLINIC ?? ""]: "clinic",
  };
  return map[priceId] ?? null;
}

export function priceIdForTier(tier: UserTier): string | null {
  switch (tier) {
    case "starter":
      return process.env.STRIPE_PRICE_STARTER?.trim() ?? null;
    case "pro":
      return process.env.STRIPE_PRICE_PRO?.trim() ?? null;
    case "clinic":
      return process.env.STRIPE_PRICE_CLINIC?.trim() ?? null;
    default:
      return null;
  }
}

export async function createCheckoutSession(params: {
  uid: string;
  email: string;
  targetTier: UserTier;
  successUrl: string;
  cancelUrl: string;
}): Promise<string> {
  const stripe = stripeClient();
  if (!stripe) throw new Error("Stripe is not configured.");

  const priceId = priceIdForTier(params.targetTier);
  if (!priceId) throw new Error(`No Stripe price configured for tier: ${params.targetTier}`);

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer_email: params.email,
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: params.successUrl,
    cancel_url: params.cancelUrl,
    metadata: { firebaseUid: params.uid, targetTier: params.targetTier },
    subscription_data: {
      metadata: { firebaseUid: params.uid, targetTier: params.targetTier },
    },
  });

  if (!session.url) throw new Error("Stripe did not return a checkout URL.");
  return session.url;
}

async function markEventProcessed(eventId: string): Promise<boolean> {
  const db = getAdminDb();
  if (!db) return false;
  const ref = db.doc(`config/stripeEvents/${eventId}`);
  const snap = await ref.get();
  if (snap.exists) return false;
  await ref.set({ processedAt: FieldValue.serverTimestamp() });
  return true;
}

export async function applySubscriptionToClinic(
  uid: string,
  tier: UserTier,
  billing: Partial<BillingInfo>,
): Promise<void> {
  const db = getAdminDb();
  if (!db) throw new Error("Firestore Admin SDK not configured.");
  if (!TIER_ORDER.includes(tier)) return;

  const ref = db.doc(`clinics/${uid}`);
  const snap = await ref.get();
  const existing = (snap.data()?.billing ?? {}) as Record<string, unknown>;

  const merged: BillingInfo = {
    provider: "stripe",
    customerId: String(billing.customerId ?? existing.customerId ?? ""),
    subscriptionId: billing.subscriptionId ?? (existing.subscriptionId as string | undefined),
    priceId: billing.priceId ?? (existing.priceId as string | undefined),
    status: billing.status ?? (existing.status as BillingInfo["status"]) ?? "active",
    currentPeriodEnd: billing.currentPeriodEnd,
    adminOverride: Boolean(existing.adminOverride),
  };

  await ref.set(
    {
      tier,
      billing: merged,
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );
}

export async function handleStripeWebhookEvent(event: Stripe.Event): Promise<void> {
  const fresh = await markEventProcessed(event.id);
  if (!fresh) return;

  const stripe = stripeClient();
  if (!stripe) return;

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const uid = session.metadata?.firebaseUid;
    if (!uid) return;

    const subscriptionId =
      typeof session.subscription === "string" ? session.subscription : session.subscription?.id;
    if (!subscriptionId) return;

    const sub = await stripe.subscriptions.retrieve(subscriptionId);
    const priceId = sub.items.data[0]?.price?.id ?? "";
    const tier = tierFromPriceId(priceId) ?? (session.metadata?.targetTier as UserTier) ?? "starter";

    await applySubscriptionToClinic(uid, tier, {
      customerId: String(session.customer ?? sub.customer ?? ""),
      subscriptionId: sub.id,
      priceId,
      status: sub.status === "active" ? "active" : sub.status === "trialing" ? "trialing" : "incomplete",
    });
    return;
  }

  if (
    event.type === "customer.subscription.updated" ||
    event.type === "customer.subscription.deleted"
  ) {
    const sub = event.data.object as Stripe.Subscription;
    const uid = sub.metadata?.firebaseUid;
    if (!uid) return;

    const db = getAdminDb();
    if (!db) return;
    const clinicSnap = await db.doc(`clinics/${uid}`).get();
    const clinicData = clinicSnap.data() as Record<string, unknown> | undefined;
    const billing = clinicData?.billing as BillingInfo | undefined;
    if (billing?.adminOverride) return;

    if (event.type === "customer.subscription.deleted" || sub.status === "canceled") {
      await applySubscriptionToClinic(uid, "free", {
        customerId: String(sub.customer ?? billing?.customerId ?? ""),
        subscriptionId: sub.id,
        priceId: sub.items.data[0]?.price?.id,
        status: "canceled",
      });
      return;
    }

    const priceId = sub.items.data[0]?.price?.id ?? "";
    const tier = tierFromPriceId(priceId);
    if (!tier) return;

    await applySubscriptionToClinic(uid, tier, {
      customerId: String(sub.customer ?? billing?.customerId ?? ""),
      subscriptionId: sub.id,
      priceId,
      status:
        sub.status === "active"
          ? "active"
          : sub.status === "trialing"
            ? "trialing"
            : sub.status === "past_due"
              ? "past_due"
              : "incomplete",
    });
  }
}

export function isStripeConfigured(): boolean {
  return Boolean(stripeClient() && process.env.STRIPE_WEBHOOK_SECRET?.trim());
}
