import { ProtectedRoute } from "@/components/ProtectedRoute";

export default function ProgramsLayout({ children }: { children: React.ReactNode }) {
  return <ProtectedRoute>{children}</ProtectedRoute>;
}
