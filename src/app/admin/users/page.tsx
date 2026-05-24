import type { Metadata } from "next";
import { UsersAdminClient } from "./UsersAdminClient";

export const metadata: Metadata = {
  title: "Admin — Users",
};

export default function AdminUsersPage() {
  return <UsersAdminClient />;
}
