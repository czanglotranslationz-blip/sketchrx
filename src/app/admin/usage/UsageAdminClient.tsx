"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { fetchAdminApi } from "@/lib/adminClient";
import { TIER_LABELS, TIER_ORDER, formatLimit, isUnlimited } from "@/lib/tiers";
import type { UserTier } from "@/types/user";

type Summary = {
  monthKey: string;
  byTier: Record<UserTier, number>;
  nearLimit: number;
  atLimit: number;
  blockedTodayTotal: number;
  rows: Array<{
    uid: string;
    email: string | null;
    tier: UserTier;
    generationsUsed: number;
    effectiveGenerationLimit: number;
    percentUsed: number | null;
    blockedToday: number;
  }>;
  nextCursor: string | null;
};

export function UsageAdminClient() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (cursor?: string) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ limit: "100" });
      if (cursor) params.set("cursor", cursor);
      const res = await fetchAdminApi(`/api/admin/usage/summary?${params.toString()}`);
      const json = (await res.json()) as Summary & { error?: string };
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      setSummary((prev) =>
        cursor && prev
          ? {
              ...json,
              rows: [...prev.rows, ...json.rows],
              byTier: json.byTier,
            }
          : json,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load summary.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <AdminShell
      title="Usage dashboard"
      description="Platform-wide generation usage, tier distribution, and accounts near limits."
    >
      {error && (
        <p className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {summary && (
        <div className="space-y-6">
          <p className="text-xs text-ink-muted">Month: {summary.monthKey}</p>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {TIER_ORDER.map((tier) => (
              <div key={tier} className="rounded-xl border border-border bg-white p-4">
                <p className="text-xs text-ink-muted">{TIER_LABELS[tier]}</p>
                <p className="text-2xl font-semibold text-ink">{summary.byTier[tier] ?? 0}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-4 text-sm">
            <span className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-1">
              Near limit (≥80%): <strong>{summary.nearLimit}</strong>
            </span>
            <span className="rounded-lg bg-red-50 border border-red-200 px-3 py-1">
              At limit: <strong>{summary.atLimit}</strong>
            </span>
            <span className="rounded-lg bg-paper-elevated border border-border px-3 py-1">
              Blocked today: <strong>{summary.blockedTodayTotal}</strong>
            </span>
          </div>

          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-paper-elevated text-left">
                  <th className="px-3 py-2">User</th>
                  <th className="px-3 py-2">Tier</th>
                  <th className="px-3 py-2">Generations</th>
                  <th className="px-3 py-2">%</th>
                  <th className="px-3 py-2">Blocked</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-white">
                {summary.rows.map((row) => (
                  <tr key={row.uid} className="hover:bg-paper/50">
                    <td className="px-3 py-2">
                      <Link
                        href={`/admin/users?uid=${encodeURIComponent(row.uid)}`}
                        className="text-accent hover:underline"
                      >
                        {row.email ?? row.uid.slice(0, 8)}
                      </Link>
                    </td>
                    <td className="px-3 py-2">{TIER_LABELS[row.tier]}</td>
                    <td className="px-3 py-2 font-mono text-xs">
                      {row.generationsUsed}
                      {!isUnlimited(row.effectiveGenerationLimit) &&
                        ` / ${formatLimit(row.effectiveGenerationLimit)}`}
                    </td>
                    <td className="px-3 py-2">
                      {row.percentUsed !== null ? `${row.percentUsed}%` : "—"}
                    </td>
                    <td className="px-3 py-2">{row.blockedToday}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {summary.nextCursor && (
            <button
              type="button"
              disabled={loading}
              onClick={() => void load(summary.nextCursor ?? undefined)}
              className="rounded-lg border border-border px-4 py-2 text-sm text-ink-muted hover:bg-paper disabled:opacity-50"
            >
              {loading ? "Loading…" : "Load more"}
            </button>
          )}
        </div>
      )}

      {loading && !summary && (
        <p className="py-8 text-sm text-ink-muted">Loading usage summary…</p>
      )}
    </AdminShell>
  );
}
