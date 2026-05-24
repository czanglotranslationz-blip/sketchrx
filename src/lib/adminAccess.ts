/**
 * Shared admin email-allowlist helpers (env bootstrap — safe on client and server).
 * For the full allowlist including Firestore-managed admins, use adminsConfig server-side
 * or the /api/admin/check endpoint client-side.
 */

export function getAdminEmailList(): string[] {
  return [...new Set(
    (process.env.ADMIN_EMAILS ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  )];
}

export function getPublicAdminEmailList(): string[] {
  return [...new Set(
    (process.env.NEXT_PUBLIC_ADMIN_EMAILS ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  )];
}

export type AdminEntry = {
  email: string;
  source: "env" | "firestore";
};

/** Bootstrap env check only — prefer isAdminEmailAsync on the server. */
export function isAdminEmail(email: string): boolean {
  const list = getAdminEmailList();
  if (list.length === 0) return false;
  return list.includes(email.trim().toLowerCase());
}

/** Env-only UI fast path — prefer useIsAdmin for the full list. */
export function isAdminUiEmail(email: string | null | undefined): boolean {
  const list = getPublicAdminEmailList();
  if (!email?.trim() || list.length === 0) return false;
  return list.includes(email.trim().toLowerCase());
}
