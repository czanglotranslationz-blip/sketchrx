import type { Metadata } from "next";
import { UsageAdminClient } from "./UsageAdminClient";

export const metadata: Metadata = {
  title: "Admin — Usage",
};

export default function AdminUsagePage() {
  return <UsageAdminClient />;
}
