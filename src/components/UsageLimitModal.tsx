"use client";

import { useState } from "react";
import type { UserTier } from "@/types/user";
import { NEXT_TIER, TIER_LABELS } from "@/lib/tiers";
import { startCheckout } from "@/lib/billingClient";

type Props = {
  open: boolean;
  onClose: () => void;
  /** What triggered the limit: "generation" or "program" */
  limitType: "generation" | "program";
  currentTier: UserTier;
  used: number;
  limit: number;
  idToken: string | null;
};

const UPGRADE_PERKS: Record<UserTier, string[]> = {
  free: [],
  starter: ["50 AI generations / month", "20 programs", "Share links for clients"],
  pro: ["150 AI generations / month", "Unlimited programs", "Custom PDF branding", "Priority generation"],
  clinic: ["500 AI generations / month", "Unlimited programs", "Multiple clinician seats", "Clinic-wide exercise library"],
};

export function UsageLimitModal({
  open,
  onClose,
  limitType,
  currentTier,
  used,
  limit,
  idToken,
}: Props) {
  const [upgrading, setUpgrading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const nextTier = NEXT_TIER[currentTier];
  const resource = limitType === "generation" ? "AI generation" : "program";
  const resourcePlural = limitType === "generation" ? "AI generations" : "programs";

  async function handleUpgrade() {
    if (!nextTier || !idToken) return;
    setUpgrading(true);
    setError(null);
    try {
      const url = await startCheckout(idToken, nextTier);
      window.location.href = url;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Checkout failed.");
      setUpgrading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm sm:flex sm:items-center sm:justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={limitType === "generation" ? "Monthly generation limit reached" : "Program limit reached"}
      onMouseDown={onClose}
    >
      <div
        className="relative flex h-full w-full flex-col overflow-hidden bg-white sm:h-auto sm:max-h-[90vh] sm:max-w-md sm:rounded-2xl sm:shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="bg-gradient-to-br from-indigo-600 to-purple-600 px-6 pt-6 pb-8 text-white shrink-0">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-xs font-semibold uppercase tracking-widest text-indigo-200 mb-1">
                {TIER_LABELS[currentTier]} plan
              </div>
              <h2 className="text-xl font-bold">
                {limitType === "generation"
                  ? "Monthly generation limit reached"
                  : "Program limit reached"}
              </h2>
            </div>
            <button
              onClick={onClose}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-white/70 hover:text-white hover:bg-white/10 transition-colors focus:outline-none focus:ring-2 focus:ring-white/40"
              aria-label="Close"
            >
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div className="mt-5">
            <div className="flex justify-between text-xs text-indigo-200 mb-1">
              <span>{used} of {limit} {resourcePlural} used</span>
              <span>Resets {limitType === "generation" ? "monthly" : "on upgrade"}</span>
            </div>
            <div className="h-2 rounded-full bg-white/20">
              <div className="h-2 rounded-full bg-white" style={{ width: "100%" }} />
            </div>
          </div>
        </div>

        <div className="overflow-y-auto px-6 py-5 flex-1">
          <p className="text-sm text-gray-600 mb-4">
            You&apos;ve reached the {resource} limit on your{" "}
            <strong>{TIER_LABELS[currentTier]}</strong> plan.
            {nextTier ? ` Upgrade to ${TIER_LABELS[nextTier]} for higher limits.` : ""}
          </p>

          {nextTier && UPGRADE_PERKS[nextTier].length > 0 && (
            <div className="rounded-xl bg-indigo-50 border border-indigo-100 p-4 mb-4">
              <p className="text-xs font-semibold text-indigo-700 uppercase tracking-wide mb-2">
                {TIER_LABELS[nextTier]} plan includes
              </p>
              <ul className="space-y-1">
                {UPGRADE_PERKS[nextTier].map((perk) => (
                  <li key={perk} className="flex items-center gap-2 text-sm text-indigo-900">
                    <svg className="h-4 w-4 text-indigo-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    {perk}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {error && (
            <p className="mb-3 text-sm text-red-600" role="alert">
              {error}
            </p>
          )}

          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="flex-1 rounded-lg border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors min-h-11"
            >
              Close
            </button>
            {nextTier ? (
              <button
                onClick={() => void handleUpgrade()}
                disabled={upgrading || !idToken}
                className="flex-1 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors min-h-11"
              >
                {upgrading ? "Redirecting…" : `Upgrade to ${TIER_LABELS[nextTier]}`}
              </button>
            ) : (
              <button
                disabled
                className="flex-1 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white opacity-60 cursor-not-allowed min-h-11"
              >
                Highest plan
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
