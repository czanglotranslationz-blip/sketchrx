"use client";

import { useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { fetchAdminApi } from "@/lib/adminClient";
import type { ImportLogEntry } from "@/lib/admin/importLogsAdmin";

export function ImportHistoryAdminClient() {
  const [logs, setLogs] = useState<ImportLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      setLoading(true);
      try {
        const res = await fetchAdminApi("/api/admin/import-logs?limit=50");
        const json = (await res.json()) as { logs?: ImportLogEntry[]; error?: string };
        if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
        setLogs(json.logs ?? []);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load logs.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <AdminShell
      title="Import history"
      description="Audit trail of bulk exercise imports (clinics/{uid}/importLogs)."
    >
      {error && (
        <p className="mb-4 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-paper-elevated text-left">
              <th className="px-3 py-2 font-medium text-ink-muted">When</th>
              <th className="px-3 py-2 font-medium text-ink-muted">Clinic</th>
              <th className="px-3 py-2 font-medium text-ink-muted">Result</th>
              <th className="px-3 py-2 font-medium text-ink-muted">By</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border bg-white">
            {loading ? (
              <tr>
                <td colSpan={4} className="px-3 py-8 text-center text-ink-muted">
                  Loading…
                </td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-3 py-8 text-center text-ink-muted">
                  No import logs yet.
                </td>
              </tr>
            ) : (
              logs.map((log) => (
                <tr key={`${log.clinicUid}-${log.id}`}>
                  <td className="px-3 py-2 text-ink-muted whitespace-nowrap">
                    {log.createdAt
                      ? new Date(log.createdAt).toLocaleString()
                      : "—"}
                    {log.dryRun && (
                      <span className="ml-2 text-xs text-amber-700">dry run</span>
                    )}
                  </td>
                  <td className="px-3 py-2 font-mono text-xs">{log.clinicUid}</td>
                  <td className="px-3 py-2">
                    <span className="text-green-700">{log.imported} new</span>
                    {" · "}
                    <span className="text-blue-700">{log.updated} updated</span>
                    {" · "}
                    <span className="text-neutral-600">{log.skipped} skipped</span>
                    {log.failed > 0 && (
                      <>
                        {" · "}
                        <span className="text-red-700">{log.failed} failed</span>
                      </>
                    )}
                    <span className="block text-xs text-ink-muted mt-0.5">
                      {log.totalRows} rows
                      {log.overwriteExisting ? " · overwrite on" : ""}
                    </span>
                  </td>
                  <td className="px-3 py-2 font-mono text-xs text-ink-muted">{log.userId}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
