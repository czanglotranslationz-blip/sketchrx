"use client";

import { useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { fetchAdminApi } from "@/lib/adminClient";
import { TIER_LABELS, TIER_ORDER, isUnlimited } from "@/lib/tiers";
import type { BillingInfo, TierOverrides, UserTier } from "@/types/user";

type EffectiveSnapshot = {
  tier: UserTier;
  limits: { generationLimit: number; programLimit: number; shareLinksEnabled: boolean; maxExercisesPerProgram: number };
  tierOverrides?: TierOverrides;
  usage: {
    monthKey: string;
    generationCount: number;
    pdfExportCount: number;
    generationBonus: number;
  };
  effectiveGenerationLimit: number;
};

type UserSnapshot = {
  uid: string;
  email: string | null;
  emailVerified?: boolean;
  disabled?: boolean;
  tier: UserTier;
  clinicName: string;
  tierOverrides?: TierOverrides;
  billing?: BillingInfo;
  effective?: EffectiveSnapshot;
  usage: {
    monthKey: string;
    generationCount: number;
    pdfExportCount: number;
    blockedToday: number;
  };
  generationAttempts: Array<{
    id: string;
    exerciseName: string;
    allowed: boolean;
    blockedReason?: string;
    severity: string;
    ipHash?: string;
    createdAt: string | null;
  }>;
};

export function UsersAdminClient() {
  const [email, setEmail] = useState("");
  const [uid, setUid] = useState("");
  const [user, setUser] = useState<UserSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tierSaving, setTierSaving] = useState(false);
  const [disablePending, setDisablePending] = useState(false);
  const [selectedTier, setSelectedTier] = useState<UserTier>("free");
  const [bonusAmount, setBonusAmount] = useState("10");
  const [usagePending, setUsagePending] = useState(false);
  const [overrideGen, setOverrideGen] = useState("");
  const [overrideReason, setOverrideReason] = useState("");
  const [overridePending, setOverridePending] = useState(false);

  async function refreshUser(targetUid: string) {
    const params = new URLSearchParams({ uid: targetUid });
    const res = await fetchAdminApi(`/api/admin/users?${params.toString()}`);
    const json = (await res.json()) as { user?: UserSnapshot; error?: string };
    if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
    if (json.user) {
      setUser(json.user);
      setSelectedTier(json.user.tier);
    }
  }

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setUser(null);
    try {
      const params = new URLSearchParams();
      if (uid.trim()) params.set("uid", uid.trim());
      else if (email.trim()) params.set("email", email.trim());
      else throw new Error("Enter an email or uid.");

      const res = await fetchAdminApi(`/api/admin/users?${params.toString()}`);
      const json = (await res.json()) as { user?: UserSnapshot; error?: string };
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      if (json.user) {
        setUser(json.user);
        setSelectedTier(json.user.tier);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lookup failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSetDisabled(disabled: boolean) {
    if (!user) return;
    setDisablePending(true);
    setError(null);
    try {
      const res = await fetchAdminApi("/api/admin/users/set-disabled", {
        method: "POST",
        json: { uid: user.uid, disabled },
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      await refreshUser(user.uid);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Account update failed.");
    } finally {
      setDisablePending(false);
    }
  }

  async function handleTierSave() {
    if (!user) return;
    setTierSaving(true);
    setError(null);
    try {
      const res = await fetchAdminApi(`/api/admin/users/${encodeURIComponent(user.uid)}/tier`, {
        method: "POST",
        json: { tier: selectedTier },
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      await refreshUser(user.uid);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tier update failed.");
    } finally {
      setTierSaving(false);
    }
  }

  async function handleUsageAction(action: string, extra?: Record<string, unknown>) {
    if (!user) return;
    setUsagePending(true);
    setError(null);
    try {
      const res = await fetchAdminApi(
        `/api/admin/users/${encodeURIComponent(user.uid)}/usage`,
        { method: "POST", json: { action, ...extra } },
      );
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      await refreshUser(user.uid);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Usage update failed.");
    } finally {
      setUsagePending(false);
    }
  }

  async function handleSetOverride() {
    if (!user) return;
    const gen = overrideGen.trim() ? parseInt(overrideGen, 10) : undefined;
    if (overrideGen.trim() && !Number.isFinite(gen)) {
      setError("Generation override must be a number.");
      return;
    }
    setOverridePending(true);
    setError(null);
    try {
      const res = await fetchAdminApi(
        `/api/admin/users/${encodeURIComponent(user.uid)}/overrides`,
        {
          method: "PATCH",
          json: {
            ...(gen !== undefined ? { generationLimit: gen } : {}),
            reason: overrideReason.trim() || undefined,
          },
        },
      );
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      setOverrideGen("");
      setOverrideReason("");
      await refreshUser(user.uid);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Override failed.");
    } finally {
      setOverridePending(false);
    }
  }

  async function handleClearOverrides() {
    if (!user) return;
    setOverridePending(true);
    try {
      const res = await fetchAdminApi(
        `/api/admin/users/${encodeURIComponent(user.uid)}/overrides`,
        { method: "DELETE", json: {} },
      );
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      await refreshUser(user.uid);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Clear overrides failed.");
    } finally {
      setOverridePending(false);
    }
  }

  const effective = user?.effective;
  const genLimit = effective?.effectiveGenerationLimit ?? -1;
  const genUsed = effective?.usage.generationCount ?? user?.usage.generationCount ?? 0;
  const bonus = effective?.usage.generationBonus ?? 0;

  return (
    <AdminShell
      title="User support"
      description="Look up clinic accounts, usage, and recent generation attempts. Set tier overrides."
    >
      <form onSubmit={(e) => void handleLookup(e)} className="flex flex-wrap gap-3">
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          className="min-w-[200px] flex-1 rounded-lg border border-border px-3 py-2 text-sm"
        />
        <input
          type="text"
          value={uid}
          onChange={(e) => setUid(e.target.value)}
          placeholder="Or Firebase uid"
          className="min-w-[200px] flex-1 rounded-lg border border-border px-3 py-2 text-sm font-mono"
        />
        <button
          type="submit"
          disabled={loading}
          className="rounded-lg bg-accent px-5 py-2 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-50"
        >
          {loading ? "Looking up…" : "Look up"}
        </button>
      </form>

      {error && (
        <p className="mt-4 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {user && (
        <div className="mt-8 space-y-6">
          <div className="rounded-xl border border-border bg-white p-5">
            <h2 className="font-serif text-lg font-semibold text-ink">Account</h2>
            <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-ink-muted">UID</dt>
                <dd className="font-mono text-xs break-all">{user.uid}</dd>
              </div>
              <div>
                <dt className="text-ink-muted">Email</dt>
                <dd>{user.email ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-ink-muted">Clinic</dt>
                <dd>{user.clinicName || "—"}</dd>
              </div>
              <div>
                <dt className="text-ink-muted">Tier</dt>
                <dd>{TIER_LABELS[user.tier]}</dd>
              </div>
              {user.billing && (
                <div>
                  <dt className="text-ink-muted">Billing</dt>
                  <dd className="font-mono text-xs">
                    {user.billing.status}
                    {user.billing.adminOverride ? " (admin override)" : ""}
                  </dd>
                </div>
              )}
              <div>
                <dt className="text-ink-muted">Email verified</dt>
                <dd>{user.emailVerified ? "Yes" : "No"}</dd>
              </div>
              <div>
                <dt className="text-ink-muted">Auth disabled</dt>
                <dd>{user.disabled ? "Yes" : "No"}</dd>
              </div>
            </dl>

            <div className="mt-4 flex flex-wrap items-end gap-3">
              <div>
                <label className="block text-xs font-medium text-ink mb-1">Set tier</label>
                <select
                  value={selectedTier}
                  onChange={(e) => setSelectedTier(e.target.value as UserTier)}
                  className="rounded-lg border border-border px-3 py-2 text-sm bg-white"
                >
                  {TIER_ORDER.map((t) => (
                    <option key={t} value={t}>
                      {TIER_LABELS[t]}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                disabled={tierSaving || selectedTier === user.tier}
                onClick={() => void handleTierSave()}
                className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-ink hover:bg-paper disabled:opacity-50"
              >
                {tierSaving ? "Saving…" : "Save tier"}
              </button>
              {user.disabled ? (
                <button
                  type="button"
                  disabled={disablePending}
                  onClick={() => {
                    if (!confirm("Re-enable this account?")) return;
                    void handleSetDisabled(false);
                  }}
                  className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-50"
                >
                  Enable account
                </button>
              ) : (
                <button
                  type="button"
                  disabled={disablePending}
                  onClick={() => {
                    if (!confirm("Disable this account? They cannot sign in.")) return;
                    void handleSetDisabled(true);
                  }}
                  className="rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-sm font-medium text-red-800 hover:bg-red-100 disabled:opacity-50"
                >
                  Disable account
                </button>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-border bg-white p-5">
            <h2 className="font-serif text-lg font-semibold text-ink">
              Usage ({user.usage.monthKey})
            </h2>
            <p className="mt-2 text-sm text-ink">
              Generations:{" "}
              <strong>
                {genUsed}
                {!isUnlimited(genLimit) && ` / ${genLimit}`}
              </strong>
              {bonus > 0 && (
                <span className="text-ink-muted"> (includes +{bonus} bonus)</span>
              )}
            </p>
            <ul className="mt-2 text-sm text-ink-muted space-y-1">
              <li>PDF exports: {user.usage.pdfExportCount}</li>
              <li>Blocked today: {user.usage.blockedToday}</li>
            </ul>
            <div className="mt-4 flex flex-wrap gap-2 items-end">
              <button
                type="button"
                disabled={usagePending || isUnlimited(genLimit)}
                onClick={() => void handleUsageAction("reset_generations")}
                className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-paper disabled:opacity-50"
              >
                Reset generations
              </button>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  value={bonusAmount}
                  onChange={(e) => setBonusAmount(e.target.value)}
                  className="w-16 rounded border border-border px-2 py-1 text-xs"
                  disabled={isUnlimited(genLimit)}
                />
                <button
                  type="button"
                  disabled={usagePending || isUnlimited(genLimit)}
                  onClick={() =>
                    void handleUsageAction("add_generation_bonus", {
                      bonus: parseInt(bonusAmount, 10) || 0,
                    })
                  }
                  className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-paper disabled:opacity-50"
                >
                  Add bonus
                </button>
              </div>
              <button
                type="button"
                disabled={usagePending}
                onClick={() => void handleUsageAction("clear_bonus")}
                className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-paper disabled:opacity-50"
              >
                Clear bonus
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-white p-5">
            <h2 className="font-serif text-lg font-semibold text-ink">Limit overrides</h2>
            {user.tierOverrides && (
              <pre className="mt-2 text-xs bg-paper-elevated p-2 rounded overflow-x-auto">
                {JSON.stringify(user.tierOverrides, null, 2)}
              </pre>
            )}
            <p className="mt-2 text-xs text-ink-muted">
              Override generation limit for this user without changing their tier label.
            </p>
            <div className="mt-3 flex flex-wrap gap-3 items-end">
              <div>
                <label className="block text-xs font-medium text-ink mb-1">
                  Generation limit override
                </label>
                <input
                  type="number"
                  value={overrideGen}
                  onChange={(e) => setOverrideGen(e.target.value)}
                  placeholder="-1 = unlimited"
                  className="w-32 rounded border border-border px-2 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink mb-1">Reason</label>
                <input
                  type="text"
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                  className="min-w-[160px] rounded border border-border px-2 py-1.5 text-sm"
                />
              </div>
              <button
                type="button"
                disabled={overridePending}
                onClick={() => void handleSetOverride()}
                className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-50"
              >
                Apply override
              </button>
              {user.tierOverrides && (
                <button
                  type="button"
                  disabled={overridePending}
                  onClick={() => void handleClearOverrides()}
                  className="rounded-lg border border-border px-4 py-2 text-sm text-ink-muted hover:bg-paper disabled:opacity-50"
                >
                  Clear overrides
                </button>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-border bg-white p-5">
            <h2 className="font-serif text-lg font-semibold text-ink">Recent generation attempts</h2>
            {user.generationAttempts.length === 0 ? (
              <p className="mt-2 text-sm text-ink-muted">None logged.</p>
            ) : (
              <ul className="mt-3 divide-y divide-border text-sm">
                {user.generationAttempts.map((a) => (
                  <li key={a.id} className="py-2 flex flex-wrap justify-between gap-2">
                    <span className="text-ink">{a.exerciseName}</span>
                    <span className={a.allowed ? "text-green-700" : "text-red-700"}>
                      {a.allowed ? "allowed" : a.blockedReason ?? "blocked"}
                    </span>
                    <span className="text-xs text-ink-muted w-full">
                      {a.createdAt ? new Date(a.createdAt).toLocaleString() : "—"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </AdminShell>
  );
}
