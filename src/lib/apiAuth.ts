import { NextResponse } from "next/server";
import { getAppCheck } from "firebase-admin/app-check";
import type { DecodedIdToken } from "firebase-admin/auth";
import { isAdminEmailAsync } from "@/lib/admin/adminsConfig";
import { getAdminAuth, isAdminConfigured, verifyIdToken, verifyIdTokenFull } from "@/lib/firebase-admin";

export type VerifiedAuth = { uid: string; decoded: DecodedIdToken };

export type AdminCaller = { uid: string; email: string };

/** Resolves Bearer token, query ?idToken=, or body idToken. */
export function extractIdToken(req: Request, bodyToken?: string): string | undefined {
  const authHeader = req.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
  const url = new URL(req.url);
  const queryToken = url.searchParams.get("idToken")?.trim();
  if (queryToken) return queryToken;
  return bodyToken?.trim() || undefined;
}

export async function requireAdminFromRequest(
  req: Request,
  bodyToken?: string,
): Promise<AdminCaller | NextResponse> {
  return requireAdminCaller(extractIdToken(req, bodyToken));
}

/**
 * Verifies a Firebase ID token via Admin SDK. Use on API routes that must not
 * trust client-supplied userIds.
 */
export async function requireVerifiedUid(
  idToken: string | undefined,
): Promise<VerifiedAuth | NextResponse> {
  if (!idToken?.trim()) {
    return NextResponse.json(
      {
        error: "Authentication required. Sign in and retry.",
        code: "auth_required",
      },
      { status: 401 },
    );
  }

  if (!isAdminConfigured()) {
    return NextResponse.json(
      {
        error:
          "Server authentication is not configured. Add FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY to the server environment.",
        code: "auth_unavailable",
      },
      { status: 503 },
    );
  }

  const decoded = await verifyIdTokenFull(idToken.trim());
  if (!decoded) {
    return NextResponse.json(
      {
        error: "Invalid or expired session. Sign in again.",
        code: "invalid_token",
      },
      { status: 401 },
    );
  }

  return { uid: decoded.uid, decoded };
}

export async function requireAdminCaller(
  idToken: string | undefined,
): Promise<AdminCaller | NextResponse> {
  const auth = await requireVerifiedUid(idToken);
  if (auth instanceof NextResponse) return auth;

  const adminAuth = getAdminAuth();
  if (!adminAuth) {
    return NextResponse.json(
      { error: "Firebase Admin Auth is not configured.", code: "auth_unavailable" },
      { status: 503 },
    );
  }

  let email = auth.decoded.email ?? "";
  if (!email) {
    try {
      const record = await adminAuth.getUser(auth.uid);
      email = record.email ?? "";
    } catch {
      return NextResponse.json({ error: "Could not resolve admin user.", code: "auth_error" }, { status: 401 });
    }
  }

  if (!(await isAdminEmailAsync(email))) {
    return NextResponse.json(
      {
        error: `Forbidden: ${email || "unknown"} is not listed as an admin.`,
        code: "admin_forbidden",
      },
      { status: 403 },
    );
  }

  return { uid: auth.uid, email };
}

export function requireEmailVerified(decoded: DecodedIdToken): NextResponse | null {
  if (process.env.REQUIRE_EMAIL_VERIFIED?.trim().toLowerCase() !== "true") {
    return null;
  }
  if (decoded.email_verified) return null;
  return NextResponse.json(
    {
      error: "Verify your email before using AI generation. Check your inbox for a verification link.",
      code: "email_not_verified",
    },
    { status: 403 },
  );
}

function appCheckEnforced(): boolean {
  return process.env.ENFORCE_APP_CHECK?.trim().toLowerCase() === "true";
}

function appCheckMonitorOnly(): boolean {
  return process.env.APP_CHECK_MONITOR_ONLY?.trim().toLowerCase() === "true";
}

export function readAppCheckToken(req: Request, bodyToken?: string): string | undefined {
  const header = req.headers.get("X-Firebase-AppCheck")?.trim();
  if (header) return header;
  return bodyToken?.trim() || undefined;
}

export async function verifyAppCheckFromRequest(
  req: Request,
  bodyToken?: string,
): Promise<NextResponse | null> {
  const token = readAppCheckToken(req, bodyToken);
  const enforce = appCheckEnforced();
  const monitor = appCheckMonitorOnly();

  if (!enforce && !monitor) return null;
  if (!token) {
    if (enforce) {
      return NextResponse.json(
        { error: "App Check token required.", code: "app_check_required" },
        { status: 401 },
      );
    }
    if (monitor) console.warn("[app-check] missing token (monitor mode)");
    return null;
  }

  if (!isAdminConfigured()) {
    if (monitor) console.warn("[app-check] Admin SDK not configured; skipping verify");
    return null;
  }

  try {
    const { getAdminDb } = await import("@/lib/firebase-admin");
    getAdminDb();
    const app = (await import("firebase-admin/app")).getApps()[0];
    if (!app) return null;
    await getAppCheck(app).verifyToken(token);
    return null;
  } catch (e) {
    if (enforce) {
      return NextResponse.json(
        { error: "Invalid App Check token.", code: "app_check_invalid" },
        { status: 401 },
      );
    }
    console.warn("[app-check] verify failed (monitor mode):", e);
    return null;
  }
}
