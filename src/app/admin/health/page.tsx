import type { Metadata } from "next";
import { HealthAdminClient } from "./HealthAdminClient";

export const metadata: Metadata = {
  title: "Admin — Health",
};

export default function AdminHealthPage() {
  return <HealthAdminClient />;
}
