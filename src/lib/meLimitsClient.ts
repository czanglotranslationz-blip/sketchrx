"use client";

import { getAuth } from "firebase/auth";
import type { TierLimits, TierOverrides, UserTier } from "@/types/user";
import { buildProtectedApiHeaders } from "@/lib/protectedApi";

export type MeLimitsResponse = {
  tier: UserTier;
  limits: TierLimits;
  tierOverrides: TierOverrides | null;
  usage: {
    monthKey: string;
    generationCount: number;
    pdfExportCount: number;
    generationBonus: number;
  };
  effectiveGenerationLimit: number;
  generationsUsed: number;
  pdfExportCount: number;
  generationBonus: number;
  unlimited: boolean;
};

export async function fetchMeLimits(): Promise<MeLimitsResponse> {
  const idToken = await getAuth().currentUser?.getIdToken();
  if (!idToken) throw new Error("Sign in required.");

  const headers = await buildProtectedApiHeaders(idToken);
  headers.Authorization = `Bearer ${idToken}`;

  const res = await fetch("/api/me/limits", { headers });
  const json = (await res.json()) as MeLimitsResponse & { error?: string };
  if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
  return json;
}
