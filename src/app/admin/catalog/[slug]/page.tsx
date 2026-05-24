import type { Metadata } from "next";
import { CatalogExercisePageClient } from "../CatalogExercisePageClient";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  return { title: `Admin — Catalog — ${slug}` };
}

export default async function AdminCatalogExercisePage({ params }: PageProps) {
  const { slug } = await params;
  return <CatalogExercisePageClient slug={slug} />;
}
