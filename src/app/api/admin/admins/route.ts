import { NextResponse } from "next/server";
import { extractIdToken, requireAdminFromRequest } from "@/lib/apiAuth";
import {
  addFirestoreAdmin,
  listAdminEntries,
  removeFirestoreAdmin,
} from "@/lib/admin/adminsConfig";

export async function GET(req: Request) {
  const admin = await requireAdminFromRequest(req);
  if (admin instanceof NextResponse) return admin;

  try {
    const admins = await listAdminEntries();
    return NextResponse.json({ admins });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed to load admins.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const admin = await requireAdminFromRequest(req);
  if (admin instanceof NextResponse) return admin;

  let body: { email?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const email = body.email?.trim();
  if (!email) {
    return NextResponse.json({ error: "email is required." }, { status: 400 });
  }

  try {
    const admins = await addFirestoreAdmin(email, admin.uid, admin.email);
    return NextResponse.json({ admins }, { status: 201 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Add failed.";
    const status = message.includes("valid") || message.includes("Already") ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(req: Request) {
  const admin = await requireAdminFromRequest(req);
  if (admin instanceof NextResponse) return admin;

  let body: { email?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const email = body.email?.trim();
  if (!email) {
    return NextResponse.json({ error: "email is required." }, { status: 400 });
  }

  try {
    const admins = await removeFirestoreAdmin(email, admin.email);
    return NextResponse.json({ admins });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Remove failed.";
    const status =
      message.includes("Cannot") || message.includes("not") ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
