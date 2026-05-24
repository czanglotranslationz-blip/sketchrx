import type { Metadata } from "next";
import { ProgramsPageClient } from "./ProgramsPageClient";

export const metadata: Metadata = {
  title: "Programs",
};

export default function ProgramsPage() {
  return <ProgramsPageClient />;
}
