import { NextResponse } from "next/server";
import { extractIdToken, requireVerifiedUid } from "@/lib/apiAuth";
import { getAdminAuth } from "@/lib/firebase-admin";
import { isAdminEmailAsync } from "@/lib/admin/adminsConfig";

/** GET /api/admin/check — whether the signed-in user is an operator admin. */
export async function GET(req: Request) {
  const auth = await requireVerifiedUid(extractIdToken(req));
  if (auth instanceof NextResponse) return auth;

  let email = auth.decoded.email ?? "";
  if (!email) {
    const adminAuth = getAdminAuth();
    if (adminAuth) {
      try {
        const record = await adminAuth.getUser(auth.uid);
        email = record.email ?? "";
      } catch {
        // ignore
      }
    }
  }

  const isAdmin = email ? await isAdminEmailAsync(email) : false;
  return NextResponse.json({ isAdmin, email: email || null });
}
