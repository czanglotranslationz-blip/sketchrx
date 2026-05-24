import type { Metadata } from "next";
import { Suspense } from "react";
import { CreatePageClient } from "./CreatePageClient";

export const metadata: Metadata = {
  title: "Create exercise",
};

export default function CreatePage() {
  return (
    <Suspense>
      <CreatePageClient />
    </Suspense>
  );
}
