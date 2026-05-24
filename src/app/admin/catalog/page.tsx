import type { Metadata } from "next";
import { Suspense } from "react";
import { CatalogAdminClient } from "./CatalogAdminClient";

export const metadata: Metadata = {
  title: "Admin — Catalog",
};

export default function AdminCatalogPage() {
  return (
    <Suspense fallback={<p className="py-8 text-sm text-ink-muted">Loading catalog…</p>}>
      <CatalogAdminClient />
    </Suspense>
  );
}
