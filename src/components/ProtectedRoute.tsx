"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { AppHeader } from "@/components/AppHeader";

export function ProtectedRoute({
  children,
  wide,
}: {
  children: React.ReactNode;
  wide?: boolean;
}) {
  const { user, ready, firebaseConfigured } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!ready) return;
    if (firebaseConfigured && !user) {
      router.replace("/login");
    }
  }, [ready, firebaseConfigured, user, router]);

  if (!ready) {
    return (
      <div className="flex min-h-full flex-1 items-center justify-center text-sm text-ink-muted">
        Loading workspace…
      </div>
    );
  }

  if (firebaseConfigured && !user) {
    return (
      <div className="flex min-h-full flex-1 items-center justify-center text-sm text-ink-muted">
        Redirecting to sign in…
      </div>
    );
  }

  return (
    <div className="app-shell flex min-h-full flex-1 flex-col">
      <AppHeader />
      {!firebaseConfigured && (
        <div
          className="mx-auto mt-4 w-full max-w-5xl rounded-md border border-accent/30 bg-accent/5 px-4 py-2 text-sm text-ink"
          role="status"
        >
          <strong className="font-medium">Firebase not configured.</strong> Add{" "}
          <code className="font-mono text-xs">NEXT_PUBLIC_FIREBASE_*</code> to{" "}
          <code className="font-mono text-xs">.env.local</code> to enable auth
          and data features.
        </div>
      )}
      <main className={`mx-auto flex w-full flex-1 flex-col px-4 sm:px-6 lg:px-8 py-6 sm:py-8 ${wide ? "max-w-7xl" : "max-w-5xl"}`}>
        {children}
      </main>
    </div>
  );
}
