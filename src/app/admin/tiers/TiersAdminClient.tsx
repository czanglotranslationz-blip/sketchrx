"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { getAllTierLimits } from "@/lib/firestore";
import { fetchAdminApi } from "@/lib/adminClient";
import { AdminSetupDocs, AdminShell } from "@/components/admin/AdminShell";
import { DEFAULT_TIER_LIMITS, TIER_LABELS, TIER_ORDER, formatLimit } from "@/lib/tiers";
import type { UserTier, TierLimits } from "@/types/user";

type EditableLimits = {
  generationLimit: string;
  programLimit: string;
  shareLinksEnabled: boolean;
  maxExercisesPerProgram: string;
};

function limitsToEditable(limits: TierLimits): EditableLimits {
  return {
    generationLimit: String(limits.generationLimit),
    programLimit: String(limits.programLimit),
    shareLinksEnabled: limits.shareLinksEnabled,
    maxExercisesPerProgram: String(limits.maxExercisesPerProgram),
  };
}

function editableToLimits(e: EditableLimits): TierLimits {
  return {
    generationLimit: parseInt(e.generationLimit, 10) || 0,
    programLimit: parseInt(e.programLimit, 10) || 0,
    shareLinksEnabled: e.shareLinksEnabled,
    maxExercisesPerProgram: parseInt(e.maxExercisesPerProgram, 10) || 0,
  };
}

const FIELD_HINT = "-1 = unlimited";

const INPUT_BASE =
  "w-full rounded-lg border border-border px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent";

function countDiffFromDefaults(values: Record<UserTier, EditableLimits>): number {
  let n = 0;
  for (const tier of TIER_ORDER) {
    const e = values[tier];
    const d = DEFAULT_TIER_LIMITS[tier];
    if (parseInt(e.generationLimit, 10) !== d.generationLimit) n++;
    if (parseInt(e.programLimit, 10) !== d.programLimit) n++;
    if (e.shareLinksEnabled !== d.shareLinksEnabled) n++;
    if (parseInt(e.maxExercisesPerProgram, 10) !== d.maxExercisesPerProgram) n++;
  }
  return n;
}

function cellClass(
  values: Record<UserTier, EditableLimits>,
  tier: UserTier,
  field: keyof EditableLimits,
): string {
  const e = values[tier];
  const def = DEFAULT_TIER_LIMITS[tier];
  let differs = false;
  if (field === "shareLinksEnabled") {
    differs = e.shareLinksEnabled !== def.shareLinksEnabled;
  } else if (field === "generationLimit") {
    differs = parseInt(e.generationLimit, 10) !== def.generationLimit;
  } else if (field === "programLimit") {
    differs = parseInt(e.programLimit, 10) !== def.programLimit;
  } else if (field === "maxExercisesPerProgram") {
    differs = parseInt(e.maxExercisesPerProgram, 10) !== def.maxExercisesPerProgram;
  }
  return differs ? `${INPUT_BASE} bg-amber-50 border-amber-300` : INPUT_BASE;
}

export function TiersAdminClient() {
  const { user, firebaseConfigured } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [values, setValues] = useState<Record<UserTier, EditableLimits>>(() =>
    Object.fromEntries(
      TIER_ORDER.map((t) => [t, limitsToEditable(DEFAULT_TIER_LIMITS[t])]),
    ) as Record<UserTier, EditableLimits>,
  );
  const [savedSnapshot, setSavedSnapshot] = useState<Record<UserTier, EditableLimits>>(() =>
    Object.fromEntries(
      TIER_ORDER.map((t) => [t, limitsToEditable(DEFAULT_TIER_LIMITS[t])]),
    ) as Record<UserTier, EditableLimits>,
  );
  const [auditEntries, setAuditEntries] = useState<
    Array<{ id: string; kind: string; changedBy: { email: string }; changedAt: string }>
  >([]);

  useEffect(() => {
    if (!firebaseConfigured || !user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    getAllTierLimits()
      .then((allLimits) => {
        const editable = Object.fromEntries(
          TIER_ORDER.map((t) => [t, limitsToEditable(allLimits[t])]),
        ) as Record<UserTier, EditableLimits>;
        setValues(editable);
        setSavedSnapshot(editable);
      })
      .catch(() => {/* use code defaults */})
      .finally(() => setLoading(false));

    void fetchAdminApi("/api/admin/tier-audit?limit=10")
      .then(async (res) => {
        const json = (await res.json()) as {
          entries?: Array<{
            id: string;
            kind: string;
            changedBy: { email: string };
            changedAt: string;
          }>;
        };
        if (res.ok) setAuditEntries(json.entries ?? []);
      })
      .catch(() => {});
  }, [firebaseConfigured, user]);

  async function handleSave() {
    if (!user) return;

    const payload = Object.fromEntries(
      TIER_ORDER.map((t) => [t, editableToLimits(values[t])]),
    ) as Record<UserTier, TierLimits>;

    const lowering = TIER_ORDER.some((tier) => {
      const next = payload[tier];
      const prev = editableToLimits(savedSnapshot[tier]);
      return (
        (prev.generationLimit >= 0 &&
          next.generationLimit >= 0 &&
          next.generationLimit < prev.generationLimit) ||
        (prev.programLimit >= 0 &&
          next.programLimit >= 0 &&
          next.programLimit < prev.programLimit)
      );
    });

    if (lowering && !confirm("You are lowering one or more limits. Users may hit caps immediately. Continue?")) {
      return;
    }

    setSaving(true);
    setError(null);
    setSuccess(false);

    try {
      const res = await fetchAdminApi("/api/admin/update-tiers", {
        method: "POST",
        json: { tiers: payload },
      });

      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(json.error ?? `HTTP ${res.status}`);
      }

      setSuccess(true);
      setSavedSnapshot(values);
      setTimeout(() => setSuccess(false), 3000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  function update(tier: UserTier, field: keyof EditableLimits, value: string | boolean) {
    setValues((prev) => ({
      ...prev,
      [tier]: { ...prev[tier], [field]: value },
    }));
  }

  function resetToDefaults() {
    setValues(
      Object.fromEntries(
        TIER_ORDER.map((t) => [t, limitsToEditable(DEFAULT_TIER_LIMITS[t])]),
      ) as Record<UserTier, EditableLimits>,
    );
  }

  if (!firebaseConfigured || !user) {
    return null;
  }

  const diffFromDefaultCount = countDiffFromDefaults(values);

  return (
    <AdminShell
      title="Tier configuration"
      description="Override tier limits stored in Firestore. Changes take effect immediately without a redeploy. Keep Free at 3 generations/month or lower for production abuse control."
    >
      {loading ? (
        <p className="mt-8 text-sm text-ink-muted">Loading current limits…</p>
      ) : (
        <>
          {diffFromDefaultCount > 0 && (
            <p className="mt-6 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              {diffFromDefaultCount} field(s) differ from shipped code defaults (highlighted).
            </p>
          )}
          <div className="mt-4 overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-paper-elevated">
                  <th className="px-4 py-3 text-left font-medium text-ink-muted">Field</th>
                  {TIER_ORDER.map((tier) => (
                    <th key={tier} className="px-4 py-3 text-left font-medium text-ink">
                      <div className="flex flex-col gap-0.5">
                        <span>{TIER_LABELS[tier]}</span>
                        <span className="text-xs text-ink-muted font-normal">
                          Default: {formatLimit(DEFAULT_TIER_LIMITS[tier].generationLimit)} gen /
                          {formatLimit(DEFAULT_TIER_LIMITS[tier].programLimit)} prog
                        </span>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {/* Generation limit */}
                <tr className="bg-white hover:bg-paper transition-colors">
                  <td className="px-4 py-3 text-ink-muted">
                    <div className="font-medium text-ink">AI generations / month</div>
                    <div className="text-xs text-ink-muted mt-0.5">{FIELD_HINT}</div>
                  </td>
                  {TIER_ORDER.map((tier) => (
                    <td key={tier} className="px-4 py-3">
                      <input
                        type="number"
                        value={values[tier].generationLimit}
                        onChange={(e) => update(tier, "generationLimit", e.target.value)}
                        className={cellClass(values, tier, "generationLimit")}
                      />
                    </td>
                  ))}
                </tr>

                {/* Program limit */}
                <tr className="bg-white hover:bg-paper transition-colors">
                  <td className="px-4 py-3">
                    <div className="font-medium text-ink">Max programs</div>
                    <div className="text-xs text-ink-muted mt-0.5">{FIELD_HINT}</div>
                  </td>
                  {TIER_ORDER.map((tier) => (
                    <td key={tier} className="px-4 py-3">
                      <input
                        type="number"
                        value={values[tier].programLimit}
                        onChange={(e) => update(tier, "programLimit", e.target.value)}
                        className={cellClass(values, tier, "programLimit")}
                      />
                    </td>
                  ))}
                </tr>

                {/* Share links */}
                <tr className="bg-white hover:bg-paper transition-colors">
                  <td className="px-4 py-3">
                    <div className="font-medium text-ink">Share links enabled</div>
                    <div className="text-xs text-ink-muted mt-0.5">Client-facing program URLs</div>
                  </td>
                  {TIER_ORDER.map((tier) => (
                    <td key={tier} className="px-4 py-3">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={values[tier].shareLinksEnabled}
                          onChange={(e) => update(tier, "shareLinksEnabled", e.target.checked)}
                          className="h-4 w-4 rounded border-border accent-accent"
                        />
                        <span className="text-xs text-ink-muted">
                          {values[tier].shareLinksEnabled ? "On" : "Off"}
                        </span>
                      </label>
                    </td>
                  ))}
                </tr>

                <tr className="bg-white hover:bg-paper transition-colors">
                  <td className="px-4 py-3">
                    <div className="font-medium text-ink">Max exercises / program</div>
                    <div className="text-xs text-ink-muted mt-0.5">{FIELD_HINT}</div>
                  </td>
                  {TIER_ORDER.map((tier) => (
                    <td key={tier} className="px-4 py-3">
                      <input
                        type="number"
                        value={values[tier].maxExercisesPerProgram}
                        onChange={(e) => update(tier, "maxExercisesPerProgram", e.target.value)}
                        className={cellClass(values, tier, "maxExercisesPerProgram")}
                      />
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>

          {auditEntries.length > 0 && (
            <div className="mt-8 rounded-xl border border-border bg-paper-elevated p-4">
              <h2 className="text-sm font-semibold text-ink">Recent tier changes</h2>
              <ul className="mt-3 space-y-2 text-xs text-ink-muted">
                {auditEntries.map((e) => (
                  <li key={e.id}>
                    <span className="font-mono text-ink">{e.kind}</span> by {e.changedBy.email}
                    {e.changedAt ? ` · ${new Date(e.changedAt).toLocaleString()}` : ""}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {error && (
            <p className="mt-4 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
              {error}
            </p>
          )}
          {success && (
            <p className="mt-4 rounded-lg bg-green-50 border border-green-200 px-4 py-3 text-sm text-green-700">
              Tier config saved to Firestore.
            </p>
          )}

          <div className="mt-6 flex gap-3">
            <button
              onClick={() => void handleSave()}
              disabled={saving}
              className="rounded-lg bg-accent px-5 py-2.5 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-50 transition-colors"
            >
              {saving ? "Saving…" : "Save to Firestore"}
            </button>
            <button
              onClick={resetToDefaults}
              className="rounded-lg border border-border px-5 py-2.5 text-sm font-medium text-ink-muted hover:bg-paper transition-colors"
            >
              Reset to code defaults
            </button>
          </div>

          <AdminSetupDocs />
        </>
      )}
    </AdminShell>
  );
}
