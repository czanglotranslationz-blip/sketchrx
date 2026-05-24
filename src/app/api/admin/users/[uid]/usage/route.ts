import { NextResponse } from "next/server";
import { requireAdminFromRequest } from "@/lib/apiAuth";
import {
  adminAdjustUserUsage,
  type UsageAdjustAction,
} from "@/lib/adminUserSupport";
import { getEffectiveTierLimitsForUser } from "@/lib/effectiveLimits";

type RouteContext = { params: Promise<{ uid: string }> };

export async function POST(req: Request, context: RouteContext) {
  const admin = await requireAdminFromRequest(req);
  if (admin instanceof NextResponse) return admin;

  const { uid } = await context.params;
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const action = String(body.action ?? "");
  let payload: UsageAdjustAction;

  switch (action) {
    case "reset_generations":
      payload = { action: "reset_generations" };
      break;
    case "set_generation_count": {
      const count = Number(body.count);
      if (!Number.isFinite(count)) {
        return NextResponse.json({ error: "count is required." }, { status: 400 });
      }
      payload = { action: "set_generation_count", count };
      break;
    }
    case "add_generation_bonus": {
      const bonus = Number(body.bonus);
      if (!Number.isFinite(bonus) || bonus <= 0) {
        return NextResponse.json({ error: "bonus must be a positive number." }, { status: 400 });
      }
      payload = {
        action: "add_generation_bonus",
        bonus,
        note: body.note ? String(body.note) : undefined,
      };
      break;
    }
    case "clear_bonus":
      payload = { action: "clear_bonus" };
      break;
    default:
      return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  }

  try {
    await adminAdjustUserUsage(uid, payload, admin.email);
    const effective = await getEffectiveTierLimitsForUser(uid);
    return NextResponse.json({ ok: true, effective });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Usage adjust failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
