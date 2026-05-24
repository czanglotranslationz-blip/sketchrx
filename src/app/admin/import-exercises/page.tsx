import type { Metadata } from "next";
import { ImportExercisesAdminClient } from "./ImportExercisesAdminClient";

export const metadata: Metadata = {
  title: "Admin — Import Exercises",
};

/**
 * /admin/import-exercises — developer-only bulk import page.
 *
 * Access is controlled client-side by NEXT_PUBLIC_ADMIN_EMAILS.
 * All writes go through /api/admin/import-exercises which enforces
 * ADMIN_EMAILS server-side using the Admin SDK.
 *
 * To grant access add to .env.local:
 *   NEXT_PUBLIC_ADMIN_EMAILS=you@example.com
 *   ADMIN_EMAILS=you@example.com
 */
export default function AdminImportExercisesPage() {
  return <ImportExercisesAdminClient />;
}
