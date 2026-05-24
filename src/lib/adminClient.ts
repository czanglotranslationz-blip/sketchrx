"use client";

import { useEffect, useMemo, useState } from "react";
import { getAuth } from "firebase/auth";
import { useAuth } from "@/lib/auth";
import { isAdminUiEmail } from "@/lib/adminAccess";
import { buildProtectedApiHeaders } from "@/lib/protectedApi";

export type AdminAccessState = {
  isAdmin: boolean;
  loading: boolean;
};

export function useIsAdmin(): AdminAccessState {
  const { user } = useAuth();
  const envAdmin = useMemo(
    () => isAdminUiEmail(user?.email ?? null),
    [user?.email],
  );
  const [state, setState] = useState<AdminAccessState>({
    isAdmin: envAdmin,
    loading: Boolean(user),
  });

  useEffect(() => {
    if (!user) {
      setState({ isAdmin: false, loading: false });
      return;
    }

    let cancelled = false;
    void (async () => {
      setState((prev) => ({ ...prev, loading: true }));
      try {
        const idToken = await getAuth().currentUser?.getIdToken();
        if (!idToken) {
          if (!cancelled) setState({ isAdmin: false, loading: false });
          return;
        }
        const headers = await buildProtectedApiHeaders(idToken);
        headers.Authorization = `Bearer ${idToken}`;
        const res = await fetch("/api/admin/check", { headers });
        const json = (await res.json()) as { isAdmin?: boolean };
        if (!cancelled) {
          setState({ isAdmin: Boolean(json.isAdmin), loading: false });
        }
      } catch {
        if (!cancelled) {
          setState({ isAdmin: envAdmin, loading: false });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user?.uid, user?.email, envAdmin]);

  return state;
}

export async function getAdminIdToken(): Promise<string> {
  const token = await getAuth().currentUser?.getIdToken();
  if (!token) throw new Error("Sign in required.");
  return token;
}

type FetchAdminOptions = {
  method?: string;
  json?: Record<string, unknown>;
};

/** Authenticated admin API call (Bearer token + optional JSON body). */
export async function fetchAdminApi(
  url: string,
  options: FetchAdminOptions = {},
): Promise<Response> {
  const idToken = await getAdminIdToken();
  const headers = await buildProtectedApiHeaders(idToken);
  headers.Authorization = `Bearer ${idToken}`;

  const method = options.method ?? (options.json !== undefined ? "POST" : "GET");
  const init: RequestInit = { method, headers };

  if (options.json !== undefined && method !== "GET" && method !== "HEAD") {
    init.body = JSON.stringify({ idToken, ...options.json });
  }

  return fetch(url, init);
}

/** Multipart admin upload (Bearer + form fields). */
export async function fetchAdminFormData(url: string, formData: FormData): Promise<Response> {
  const idToken = await getAdminIdToken();
  const headers: Record<string, string> = {
    Authorization: `Bearer ${idToken}`,
  };
  const appCheckHeaders = await buildProtectedApiHeaders(idToken);
  if (appCheckHeaders["X-Firebase-AppCheck"]) {
    headers["X-Firebase-AppCheck"] = appCheckHeaders["X-Firebase-AppCheck"];
  }
  formData.set("idToken", idToken);
  return fetch(url, { method: "POST", headers, body: formData });
}
