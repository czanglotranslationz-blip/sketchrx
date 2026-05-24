"use client";

import { SettingsCard } from "./SettingsCard";
import { SHARE_EXPIRY_OPTIONS } from "@/lib/share-expiry";

type Props = {
  defaultShareExpiryDays: number;
  omitHandoutLabelOnShare: boolean;
  onExpiryDays: (days: number) => void;
  onOmitLabelOnShare: (omit: boolean) => void;
};

export function SharingSettingsCard({
  defaultShareExpiryDays,
  omitHandoutLabelOnShare,
  onExpiryDays,
  onOmitLabelOnShare,
}: Props) {
  return (
    <SettingsCard
      title="Sharing & privacy"
      subtitle="Defaults for client handout links."
    >
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-ink mb-1.5">
            Default link expiry
          </label>
          <select
            value={String(defaultShareExpiryDays)}
            onChange={(e) => onExpiryDays(Number(e.target.value))}
            className="w-full max-w-xs rounded border border-border bg-white px-3 py-2 text-sm outline-none focus:border-accent focus:ring-1 focus:ring-accent"
          >
            {SHARE_EXPIRY_OPTIONS.map((o) => (
              <option key={o.days} value={o.days}>
                {o.label}
              </option>
            ))}
          </select>
          <p className="mt-1.5 text-xs text-ink-muted">
            New share links expire automatically. You can revoke links anytime.
          </p>
        </div>

        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={omitHandoutLabelOnShare}
            onChange={(e) => onOmitLabelOnShare(e.target.checked)}
            className="mt-1 h-4 w-4 rounded border-border text-accent focus:ring-accent"
          />
          <span className="text-sm text-ink">
            Never show handout label on share links
            <span className="block text-xs text-ink-muted mt-0.5">
              Labels can still appear on PDFs you export.
            </span>
          </span>
        </label>
      </div>
    </SettingsCard>
  );
}
