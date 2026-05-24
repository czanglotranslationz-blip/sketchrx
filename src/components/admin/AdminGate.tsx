"use client";

import type { ReactNode } from "react";
import { useAuth } from "@/lib/auth";
import { useIsAdmin } from "@/lib/adminClient";

type Props = {
  children: ReactNode;
};

export function AdminGate({ children }: Props) {
  const { user, firebaseConfigured } = useAuth();
  const { isAdmin, loading } = useIsAdmin();

  if (!firebaseConfigured || !user) {
    return (
      <div className="mx-auto max-w-2xl py-16 text-center">
        <p className="text-sm text-ink-muted">Sign in to access the admin panel.</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl py-16 text-center">
        <p className="text-sm text-ink-muted">Checking admin access…</p>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-2xl py-16 text-center">
        <p className="text-sm text-ink-muted">
          Access denied. Your account ({user.email}) is not listed as an operator admin.
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
