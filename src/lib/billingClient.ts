import type { BillingInfo, UserTier } from "@/types/user";
import type { TierLimits } from "@/types/user";

export type BillingStatusResponse = {
  tier: UserTier;
  billing: BillingInfo | null;
  limits: TierLimits;
};

export async function fetchBillingStatus(idToken: string): Promise<BillingStatusResponse> {
  const res = await fetch("/api/billing/status", {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (!res.ok) {
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(json.error ?? `HTTP ${res.status}`);
  }
  return (await res.json()) as BillingStatusResponse;
}

export async function startCheckout(idToken: string, targetTier: UserTier): Promise<string> {
  const res = await fetch("/api/billing/create-checkout-session", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${idToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ targetTier }),
  });
  const json = (await res.json()) as { url?: string; error?: string };
  if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
  if (!json.url) throw new Error("No checkout URL returned.");
  return json.url;
}
