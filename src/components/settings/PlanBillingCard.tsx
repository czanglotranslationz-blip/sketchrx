"use client";

import { useState } from "react";
import type { BillingInfo, UserTier } from "@/types/user";
import { NEXT_TIER, TIER_LABELS } from "@/lib/tiers";
import { SettingsCard } from "./SettingsCard";
import { startCheckout } from "@/lib/billingClient";

type Props = {
  tier: UserTier;
  billing: BillingInfo | null;
  idToken: string | null;
};

export function PlanBillingCard({ tier, billing, idToken }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nextTier = NEXT_TIER[tier];

  async function handleUpgrade(target: UserTier) {
    if (!idToken) return;
    setLoading(true);
    setError(null);
    try {
      const url = await startCheckout(idToken, target);
      window.location.href = url;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Checkout failed.");
      setLoading(false);
    }
  }

  const stripeStatus = billing?.status;
  const showBillingStatus = billing?.provider === "stripe" && stripeStatus;

  return (
    <SettingsCard
      title="Plan & billing"
      subtitle="Upgrade your plan via Stripe (test mode)."
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-ink-muted">Current plan</span>
          <span className="rounded-full border border-border px-2.5 py-0.5 text-xs font-medium text-ink">
            {TIER_LABELS[tier]}
          </span>
          {showBillingStatus && (
            <span className="text-xs text-ink-muted">
              Stripe: {stripeStatus}
              {billing?.adminOverride ? " (admin override)" : ""}
            </span>
          )}
        </div>

        {nextTier && (
          <button
            type="button"
            disabled={loading || !idToken}
            onClick={() => void handleUpgrade(nextTier)}
            className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-50 transition min-h-11"
          >
            {loading ? "Redirecting…" : `Upgrade to ${TIER_LABELS[nextTier]}`}
          </button>
        )}

        {!nextTier && (
          <p className="text-sm text-ink-muted">You are on the highest plan tier.</p>
        )}

        {error && (
          <p className="text-sm text-red-600" role="alert">
            {error}
          </p>
        )}

        <p className="text-xs text-ink-muted">
          Billing uses Stripe test mode. Configure price IDs in server environment variables.
        </p>
      </div>
    </SettingsCard>
  );
}
