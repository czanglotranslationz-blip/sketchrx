import type { Metadata } from "next";
import Link from "next/link";
import { AdminGate } from "@/components/admin/AdminGate";
import { AdminSetupDocs } from "@/components/admin/AdminShell";

export const metadata: Metadata = {
  title: "Admin",
};

const CARDS = [
  {
    href: "/admin/catalog",
    title: "Shared catalog",
    description: "Search and edit exercises in the shared library without a CSV import.",
  },
  {
    href: "/admin/import-exercises",
    title: "Import exercises",
    description: "Bulk-import images and metadata from CSV into sharedExercises.",
  },
  {
    href: "/admin/import-history",
    title: "Import history",
    description: "Audit log of recent bulk imports across clinics.",
  },
  {
    href: "/admin/tiers",
    title: "Tier configuration",
    description: "Override generation and program limits in Firestore config/tiers.",
  },
  {
    href: "/admin/usage",
    title: "Usage dashboard",
    description: "Tier distribution, accounts near generation limits, and blocked attempts.",
  },
  {
    href: "/admin/admins",
    title: "Manage admins",
    description: "Add or remove operator access without redeploying env vars.",
  },
  {
    href: "/admin/users",
    title: "User support",
    description: "Look up accounts, usage, generation attempts, and set tier overrides.",
  },
  {
    href: "/admin/health",
    title: "System health",
    description: "Firebase Admin SDK, Firestore, and environment checks.",
  },
] as const;

export default function AdminHubPage() {
  return (
    <AdminGate>
      <div className="mx-auto max-w-4xl">
        <p className="font-mono text-xs uppercase tracking-widest text-ink-muted">Admin</p>
        <div className="mt-1 flex items-center justify-between gap-2">
          <h1 className="font-serif text-2xl font-semibold leading-snug text-ink">Operations console</h1>
          <span className="text-xs text-ink-muted bg-amber-50 border border-amber-200 px-2 py-1 rounded font-medium">
            Developer only
          </span>
        </div>
        <p className="mt-2 text-sm text-ink-muted">
          Operator tools for catalog content, tier limits, imports, and platform health.
        </p>

        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {CARDS.map((card) => (
            <li key={card.href}>
              <Link
                href={card.href}
                className="block h-full rounded-xl border border-border bg-white p-5 shadow-sm transition hover:border-accent/40 hover:shadow-md"
              >
                <h2 className="font-serif text-lg font-semibold text-ink">{card.title}</h2>
                <p className="mt-2 text-sm text-ink-muted">{card.description}</p>
                <span className="mt-4 inline-block text-xs font-medium text-accent">Open →</span>
              </Link>
            </li>
          ))}
        </ul>

        <AdminSetupDocs />
      </div>
    </AdminGate>
  );
}
