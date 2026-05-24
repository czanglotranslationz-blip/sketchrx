"use client";

import { useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { fetchAdminApi } from "@/lib/adminClient";
import type { HealthCheck } from "@/lib/admin/healthChecks";

export function HealthAdminClient() {
  const [checks, setChecks] = useState<HealthCheck[]>([]);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [allOk, setAllOk] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminApi("/api/admin/health");
      const json = (await res.json()) as {
        checks?: HealthCheck[];
        projectId?: string | null;
        allOk?: boolean;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      setChecks(json.checks ?? []);
      setProjectId(json.projectId ?? null);
      setAllOk(Boolean(json.allOk));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Health check failed.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  return (
    <AdminShell
      title="System health"
      description="Read-only checks for Firebase Admin SDK, Firestore, and environment configuration."
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-ink-muted hover:bg-paper disabled:opacity-50"
          >
            {loading ? "Checking…" : "Refresh"}
          </button>
          {projectId && (
            <p className="text-xs text-ink-muted font-mono">Project: {projectId}</p>
          )}
          {!loading && (
            <span
              className={`text-xs font-medium px-2 py-1 rounded ${
                allOk
                  ? "bg-green-50 text-green-800 border border-green-200"
                  : "bg-amber-50 text-amber-900 border border-amber-200"
              }`}
            >
              {allOk ? "All checks passed" : "Some checks failed"}
            </span>
          )}
        </div>

        {error && (
          <p className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <ul className="space-y-2">
          {checks.map((check) => (
            <li
              key={check.id}
              className={`rounded-lg border px-4 py-3 ${
                check.ok ? "border-green-200 bg-green-50/50" : "border-red-200 bg-red-50/50"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-ink">{check.label}</p>
                <span
                  className={`text-xs font-semibold uppercase ${
                    check.ok ? "text-green-700" : "text-red-700"
                  }`}
                >
                  {check.ok ? "OK" : "Fail"}
                </span>
              </div>
              <p className="mt-1 text-xs text-ink-muted">{check.detail}</p>
            </li>
          ))}
        </ul>
      </div>
    </AdminShell>
  );
}
