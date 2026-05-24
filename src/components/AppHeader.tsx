"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { MoveSketchLogo } from "@/components/MoveSketchLogo";
import { isDeveloperMode } from "@/lib/developerMode";

const NAV: { href: string; label: string }[] = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/create", label: "Create" },
  { href: "/library", label: "Library" },
  { href: "/programs", label: "Programs" },
  { href: "/settings", label: "Settings" },
];

const DEV_MODE = isDeveloperMode();

export function AppHeader() {
  const { user, signOutUser, firebaseConfigured } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  async function handleSignOut() {
    await signOutUser();
    router.push("/login");
  }

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-paper/90 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-2 px-4">
        <Link href="/dashboard" className="flex items-center shrink-0 text-ink">
          <MoveSketchLogo height={56} />
        </Link>
        {DEV_MODE && (
          <span className="hidden sm:inline rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-700 border border-amber-300">
            Dev Mode
          </span>
        )}

        {/* Horizontally scrollable nav — works on narrow phones without a hamburger */}
        <nav
          className="scrollbar-none flex flex-1 items-center gap-0.5 overflow-x-auto"
          aria-label="Main"
        >
          {NAV.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              aria-current={pathname === href || pathname.startsWith(href + "/") ? "page" : undefined}
              className={`shrink-0 snap-start rounded-lg px-3 min-h-11 flex items-center text-sm transition ${
                pathname === href || pathname.startsWith(href + "/")
                  ? "bg-accent/10 font-medium text-accent"
                  : "text-ink-muted hover:text-ink hover:bg-paper-elevated"
              }`}
            >
              {label}
            </Link>
          ))}
        </nav>

        <button
          type="button"
          onClick={() => void handleSignOut()}
          disabled={!firebaseConfigured}
          className="shrink-0 rounded-lg border border-border px-3 min-h-11 flex items-center text-xs font-medium text-ink-muted hover:text-ink hover:bg-paper-elevated disabled:cursor-not-allowed disabled:opacity-40 transition"
        >
          {user ? "Sign out" : "—"}
        </button>
      </div>
    </header>
  );
}
