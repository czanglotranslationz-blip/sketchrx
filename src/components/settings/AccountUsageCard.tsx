"use client";

import type { UserTier } from "@/types/user";
import { isUnlimited, TIER_LABELS } from "@/lib/tiers";
import { SettingsCard } from "./SettingsCard";
import { UsageStatCard } from "./UsageStatCard";

type Props = {
  tier: UserTier;
  generationLimit: number;
  generationsUsed: number;
  pdfExportCount: number;
  loading: boolean;
};

export function AccountUsageCard({
  tier,
  generationLimit,
  generationsUsed,
  pdfExportCount,
  loading,
}: Props) {
  const unlimited = isUnlimited(generationLimit);
  const remaining = unlimited ? null : Math.max(generationLimit - generationsUsed, 0);

  const generationsRemainingDisplay = loading
    ? null
    : unlimited
    ? "Unlimited"
    : remaining;

  const generationsUsedDisplay = loading ? null : generationsUsed;
  const exportsDisplay = loading ? null : pdfExportCount;

  return (
    <SettingsCard
      title="Account usage"
      subtitle="Track generation, export, and storage usage."
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <p className="text-sm text-ink-muted">Plan</p>
          <span className="rounded-full border border-border px-2.5 py-0.5 text-xs font-medium text-ink">
            {TIER_LABELS[tier]}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <UsageStatCard
            label="Generations remaining"
            value={generationsRemainingDisplay}
            sub={unlimited ? undefined : `of ${generationLimit} this month`}
            progress={
              !unlimited && !loading && generationLimit > 0
                ? { used: generationsUsed, limit: generationLimit }
                : undefined
            }
          />
          <UsageStatCard
            label="Generated"
            value={generationsUsedDisplay}
            sub="this month"
          />
          <UsageStatCard
            label="PDF exports"
            value={exportsDisplay}
            sub="this month"
          />
          <UsageStatCard
            label="Storage"
            value={null}
            sub="Not tracked yet"
          />
        </div>
      </div>
    </SettingsCard>
  );
}
