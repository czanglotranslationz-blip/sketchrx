import { NextResponse } from "next/server";
import { getRequestIp, checkSignupIpLimit } from "@/lib/rateLimitIp";

/**
 * POST /api/auth/can-signup
 * Pre-check signup rate limit by IP (no auth required).
 */
export async function POST(req: Request) {
  const maxPerDay = parseInt(process.env.SIGNUP_MAX_PER_IP_PER_DAY ?? "5", 10) || 5;
  const ip = getRequestIp(req);
  const result = await checkSignupIpLimit(ip, maxPerDay);

  if (!result.allowed) {
    return NextResponse.json(
      {
        error: "Too many accounts created from this network today. Try again tomorrow or contact support.",
        code: "signup_rate_limit_exceeded",
        maxPerDay: result.max,
      },
      { status: 429 },
    );
  }

  return NextResponse.json({ allowed: true });
}
