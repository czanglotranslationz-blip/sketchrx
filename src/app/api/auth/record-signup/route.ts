import { NextResponse } from "next/server";
import { requireVerifiedUid } from "@/lib/apiAuth";
import { getRequestIp, incrementSignupIpCount } from "@/lib/rateLimitIp";

/**
 * POST /api/auth/record-signup
 * Body: { idToken } — increments signup counter for caller IP after account creation.
 */
export async function POST(req: Request) {
  let body: { idToken?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const auth = await requireVerifiedUid(body.idToken);
  if (auth instanceof NextResponse) return auth;
  void auth;

  await incrementSignupIpCount(getRequestIp(req));

  return NextResponse.json({ ok: true });
}
