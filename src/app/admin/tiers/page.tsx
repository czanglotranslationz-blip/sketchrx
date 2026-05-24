import type { Metadata } from "next";
import { TiersAdminClient } from "./TiersAdminClient";

export const metadata: Metadata = {
  title: "Admin — Tier Config",
};

/**
 * /admin/tiers — developer-only page.
 *
 * Access is controlled client-side by comparing the signed-in user's email
 * against NEXT_PUBLIC_ADMIN_EMAILS. All writes go through
 * /api/admin/update-tiers which validates ADMIN_EMAILS server-side using the
 * Admin SDK, so the client-side check is a UX gate only.
 *
 * To grant access:
 *   NEXT_PUBLIC_ADMIN_EMAILS=you@example.com   (shown in UI)
 *   ADMIN_EMAILS=you@example.com               (enforced server-side)
 */
export default function AdminTiersPage() {
  return <TiersAdminClient />;
}
