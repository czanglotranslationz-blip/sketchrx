"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { fetchAdminApi } from "@/lib/adminClient";
import type { AdminEntry } from "@/lib/adminAccess";

export function AdminsAdminClient() {
  const [admins, setAdmins] = useState<AdminEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newEmail, setNewEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminApi("/api/admin/admins");
      const json = (await res.json()) as { admins?: AdminEntry[]; error?: string };
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      setAdmins(json.admins ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load admins.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setActionError(null);
    try {
      const res = await fetchAdminApi("/api/admin/admins", {
        method: "POST",
        json: { email: newEmail.trim() },
      });
      const json = (await res.json()) as { admins?: AdminEntry[]; error?: string };
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      setAdmins(json.admins ?? []);
      setNewEmail("");
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Add failed.");
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove(entry: AdminEntry) {
    if (entry.source === "env") return;
    if (!confirm(`Remove admin access for ${entry.email}?`)) return;
    setActionError(null);
    try {
      const res = await fetchAdminApi("/api/admin/admins", {
        method: "DELETE",
        json: { email: entry.email },
      });
      const json = (await res.json()) as { admins?: AdminEntry[]; error?: string };
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      setAdmins(json.admins ?? []);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Remove failed.");
    }
  }

  return (
    <AdminShell
      title="Manage admins"
      description="Add or remove operator access. Bootstrap admins from ADMIN_EMAILS env cannot be removed here."
    >
      <div className="space-y-6">
        <form onSubmit={(e) => void handleAdd(e)} className="flex flex-wrap gap-3 items-end">
          <div className="min-w-[240px] flex-1">
            <label className="block text-xs font-medium text-ink mb-1">Add admin by email</label>
            <input
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="teammate@example.com"
              required
              className="w-full rounded-lg border border-border px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={saving || !newEmail.trim()}
            className="rounded-lg bg-accent px-5 py-2 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-50"
          >
            {saving ? "Adding…" : "Add admin"}
          </button>
        </form>

        {actionError && (
          <p className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
            {actionError}
          </p>
        )}

        {error && (
          <p className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-paper-elevated text-left">
                <th className="px-3 py-2 font-medium text-ink-muted">Email</th>
                <th className="px-3 py-2 font-medium text-ink-muted">Source</th>
                <th className="px-3 py-2 font-medium text-ink-muted text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-white">
              {loading ? (
                <tr>
                  <td colSpan={3} className="px-3 py-8 text-center text-ink-muted">
                    Loading…
                  </td>
                </tr>
              ) : admins.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-3 py-8 text-center text-ink-muted">
                    No admins configured.
                  </td>
                </tr>
              ) : (
                admins.map((entry) => (
                  <tr key={entry.email}>
                    <td className="px-3 py-2 font-mono text-ink">{entry.email}</td>
                    <td className="px-3 py-2 text-ink-muted">
                      {entry.source === "env" ? (
                        <span title="Set in ADMIN_EMAILS deployment env">Env bootstrap</span>
                      ) : (
                        "Managed"
                      )}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {entry.source === "firestore" ? (
                        <button
                          type="button"
                          onClick={() => void handleRemove(entry)}
                          className="text-xs font-medium text-red-600 hover:underline"
                        >
                          Remove
                        </button>
                      ) : (
                        <span className="text-xs text-ink-muted">Locked</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <p className="text-xs text-ink-muted">
          New admins must sign in with the same Firebase Auth email. At least one admin must always
          remain. For production bootstrap access, keep{" "}
          <code className="font-mono bg-paper-elevated px-1 rounded">ADMIN_EMAILS</code> set in
          deployment env.
        </p>
      </div>
    </AdminShell>
  );
}
