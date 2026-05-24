"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { AdminGate } from "./AdminGate";

const NAV: { href: string; label: string; description?: string }[] = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/catalog", label: "Catalog" },
  { href: "/admin/import-exercises", label: "Import" },
  { href: "/admin/import-history", label: "Import history" },
  { href: "/admin/tiers", label: "Tiers" },
  { href: "/admin/usage", label: "Usage" },
  { href: "/admin/admins", label: "Admins" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/health", label: "Health" },
];

type Props = {
  title: string;
  description?: string;
  children: ReactNode;
};

export function AdminShell({ title, description, children }: Props) {
  const pathname = usePathname();

  return (
    <AdminGate>
      <div className="mx-auto max-w-6xl">
        <p className="font-mono text-xs uppercase tracking-widest text-ink-muted">Admin</p>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
          <h1 className="font-serif text-2xl font-semibold leading-snug text-ink">{title}</h1>
          <span className="text-xs text-ink-muted bg-amber-50 border border-amber-200 px-2 py-1 rounded font-medium">
            Developer only
          </span>
        </div>
        {description && <p className="mt-2 max-w-2xl text-sm text-ink-muted">{description}</p>}

        <div className="mt-8 flex flex-col gap-8 lg:flex-row">
          <nav
            className="flex shrink-0 flex-row flex-wrap gap-1 lg:w-44 lg:flex-col lg:flex-nowrap"
            aria-label="Admin"
          >
            {NAV.map(({ href, label }) => {
              const active =
                href === "/admin"
                  ? pathname === "/admin"
                  : pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link
                  key={href}
                  href={href}
                  className={`rounded-lg px-3 py-2 text-sm transition ${
                    active
                      ? "bg-accent/10 font-medium text-accent"
                      : "text-ink-muted hover:bg-paper-elevated hover:text-ink"
                  }`}
                >
                  {label}
                </Link>
              );
            })}
          </nav>

          <div className="min-w-0 flex-1">{children}</div>
        </div>
      </div>
    </AdminGate>
  );
}

export function AdminSetupDocs() {
  return (
    <div className="mt-8 rounded-xl bg-paper-elevated border border-border p-4">
      <p className="text-xs font-semibold text-ink mb-2 uppercase tracking-wide">Setup</p>
      <p className="text-xs text-ink-muted">
        Add to <code className="font-mono bg-gray-100 px-1 rounded">.env.local</code> (both required in
        production):
      </p>
      <pre className="mt-2 text-xs font-mono bg-gray-50 border border-gray-200 rounded p-3 overflow-x-auto">
        {`NEXT_PUBLIC_ADMIN_EMAILS=you@example.com
ADMIN_EMAILS=you@example.com`}
      </pre>
      <p className="mt-2 text-xs text-ink-muted">
        <code className="font-mono bg-gray-100 px-1 rounded">ADMIN_EMAILS</code> bootstrap operators
        (deployment env). Additional admins can be added at{" "}
        <code className="font-mono bg-gray-100 px-1 rounded">/admin/admins</code>. An empty bootstrap
        list with no Firestore admins always denies access.
      </p>
      <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-ink">Security (production)</p>
      <p className="mt-1 text-xs text-ink-muted">
        Production values live in{" "}
        <code className="font-mono bg-gray-100 px-1 rounded">apphosting.production.yaml</code>. See{" "}
        <code className="font-mono bg-gray-100 px-1 rounded">docs/SECURITY_ABUSE_DEFERRAL.md</code> and{" "}
        <code className="font-mono bg-gray-100 px-1 rounded">docs/FIREBASE_APP_CHECK_SETUP.md</code>.
      </p>
      <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-ink">Security flags (local dev)</p>
      <pre className="mt-2 text-xs font-mono bg-gray-50 border border-gray-200 rounded p-3 overflow-x-auto">
        {`RATE_LIMIT_SALT=local-dev-only
GENERATE_IP_RATE_LIMIT_ENABLED=false
GENERATE_IP_MAX_PER_HOUR=40
SIGNUP_MAX_PER_IP_PER_DAY=5
NEXT_PUBLIC_RECAPTCHA_SITE_KEY=
NEXT_PUBLIC_APP_CHECK_DEBUG_TOKEN=
APP_CHECK_MONITOR_ONLY=false
ENFORCE_APP_CHECK=false
REQUIRE_EMAIL_VERIFIED=false`}
      </pre>
    </div>
  );
}
