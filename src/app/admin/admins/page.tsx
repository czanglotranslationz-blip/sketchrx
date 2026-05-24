import type { Metadata } from "next";
import { AdminsAdminClient } from "./AdminsAdminClient";

export const metadata: Metadata = {
  title: "Admin — Admins",
};

export default function AdminAdminsPage() {
  return <AdminsAdminClient />;
}
