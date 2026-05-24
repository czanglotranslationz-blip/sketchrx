import type { Metadata } from "next";
import { ImportHistoryAdminClient } from "./ImportHistoryAdminClient";

export const metadata: Metadata = {
  title: "Admin — Import history",
};

export default function AdminImportHistoryPage() {
  return <ImportHistoryAdminClient />;
}
