import type { Metadata } from "next";
import { ProgramBuilderClient } from "./ProgramBuilderClient";

export const metadata: Metadata = {
  title: "Program Builder",
};

export default async function ProgramBuilderPage({
  params,
}: {
  params: Promise<{ programId: string }>;
}) {
  const { programId } = await params;
  return <ProgramBuilderClient programId={programId} />;
}
