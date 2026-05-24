import type { Metadata } from "next";
import { LibraryPageClient } from "./LibraryPageClient";

export const metadata: Metadata = {
  title: "Library",
};

export default function LibraryPage() {
  return <LibraryPageClient />;
}
