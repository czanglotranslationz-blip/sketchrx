"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";

export function LoginSessionRedirect() {
  const { user, ready, firebaseConfigured } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!ready) return;
    if (firebaseConfigured && user) {
      router.replace("/dashboard");
    }
  }, [ready, firebaseConfigured, user, router]);

  return null;
}
