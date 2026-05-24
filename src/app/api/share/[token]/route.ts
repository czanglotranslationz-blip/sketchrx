import { NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase-admin";
import { handoutLabelForDisplay } from "@/lib/handout-label";
import type { ExerciseProgram } from "@/types/program";

/**
 * GET /api/share/[token]
 *
 * Validates a program share token and returns the program data for display.
 * Does not require authentication.
 * Reads from programShares/{token} then clinics/{clinicUserId}/programs/{programId}.
 * Returns only the fields needed for the client-facing share page.
 */

type ProgramShareDoc = {
  token: string;
  clinicUserId: string;
  programId: string;
  enabled: boolean;
  expiresAt?: { toDate: () => Date } | Date | null;
  createdAt: unknown;
};

type ShareResponseProgram = Pick<
  ExerciseProgram,
  "id" | "title" | "patientLabel" | "items"
>;

type ShareResponse = {
  program: ShareResponseProgram;
  clinicName?: string;
  clinicianName?: string;
  logoUrl?: string;
  disclaimer?: string;
};

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;

  if (!token || token.length < 10) {
    return NextResponse.json({ error: "Invalid share token." }, { status: 400 });
  }

  const db = getAdminDb();
  if (!db) {
    return NextResponse.json(
      {
        error:
          "Share links require Firebase Admin credentials on the server. " +
          "Add FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY to .env.local (or set GOOGLE_APPLICATION_CREDENTIALS), then restart the dev server.",
      },
      { status: 503 },
    );
  }

  // ── 1. Fetch share token doc ────────────────────────────────────────────────
  const shareSnap = await db.doc(`programShares/${token}`).get();
  if (!shareSnap.exists) {
    return NextResponse.json({ error: "Share link not found." }, { status: 404 });
  }

  const shareData = shareSnap.data() as ProgramShareDoc;

  if (!shareData.enabled) {
    return NextResponse.json({ error: "This share link has been disabled." }, { status: 410 });
  }

  if (shareData.expiresAt) {
    const expiry =
      shareData.expiresAt instanceof Date
        ? shareData.expiresAt
        : typeof (shareData.expiresAt as { toDate?: () => Date }).toDate === "function"
        ? (shareData.expiresAt as { toDate: () => Date }).toDate()
        : null;
    if (expiry && expiry < new Date()) {
      return NextResponse.json({ error: "This share link has expired." }, { status: 410 });
    }
  }

  const { clinicUserId, programId } = shareData;

  // ── 2. Fetch program ────────────────────────────────────────────────────────
  const programSnap = await db
    .doc(`clinics/${clinicUserId}/programs/${programId}`)
    .get();

  if (!programSnap.exists) {
    return NextResponse.json({ error: "Program not found." }, { status: 404 });
  }

  const rawProgram = programSnap.data() as Record<string, unknown>;

  // ── 3. Fetch clinic settings (name/logo only) ─────────────────────────────
  const clinicSnap = await db.doc(`clinics/${clinicUserId}`).get();
  const clinicData = clinicSnap.exists
    ? (clinicSnap.data() as Record<string, unknown>)
    : {};

  // ── 4. Build safe response — strip sensitive fields ────────────────────────
  const items = Array.isArray(rawProgram.items)
    ? (rawProgram.items as Record<string, unknown>[]).map((item) => ({
        id: String(item.id ?? ""),
        exerciseId: String(item.exerciseId ?? ""),
        name: String(item.name ?? ""),
        imageUrl: String(item.imageUrl ?? ""),
        bodyArea: String(item.bodyArea ?? ""),
        equipment: String(item.equipment ?? ""),
        instructions: Array.isArray(item.instructions)
          ? (item.instructions as string[])
          : [],
        sets: String(item.sets ?? ""),
        reps: String(item.reps ?? ""),
        frequency: String(item.frequency ?? ""),
        notes: String(item.notes ?? ""),
        attachments: Array.isArray(item.attachments)
          ? (item.attachments as Record<string, unknown>[])
              .filter((a) => Boolean(a.clinicianApproved))
              .map((a) => ({
                id: String(a.id ?? ""),
                label: String(a.label ?? ""),
                url: String(a.url ?? ""),
                type: (["video", "website", "other"].includes(String(a.type))
                  ? String(a.type)
                  : "other") as "video" | "website" | "other",
                clinicianApproved: true,
              }))
          : [],
        order: Number(item.order ?? 0),
      }))
    : [];

  const omitHandoutLabelOnShare = Boolean(clinicData.omitHandoutLabelOnShare);
  const labelForShare = handoutLabelForDisplay(
    rawProgram.patientLabel ? String(rawProgram.patientLabel) : undefined,
    omitHandoutLabelOnShare,
    true,
  );

  const response: ShareResponse = {
    program: {
      id: programSnap.id,
      title: String(rawProgram.title ?? ""),
      patientLabel: labelForShare,
      items,
    },
    clinicName: clinicData.clinicName ? String(clinicData.clinicName) : undefined,
    clinicianName: clinicData.clinicianName
      ? String(clinicData.clinicianName)
      : undefined,
    logoUrl: clinicData.logoUrl ? String(clinicData.logoUrl) : undefined,
    disclaimer: clinicData.defaultDisclaimer
      ? String(clinicData.defaultDisclaimer)
      : undefined,
  };

  return NextResponse.json(response);
}
