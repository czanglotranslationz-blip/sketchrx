import { NextResponse } from "next/server";
import { requireAdminFromRequest } from "@/lib/apiAuth";
import { adminGetSharedExercise, adminPatchSharedExercise } from "@/lib/admin/catalogAdmin";
import { validateCatalogImageUpload } from "@/lib/admin/catalogImageValidation";
import { uploadExerciseImageBuffer } from "@/lib/admin/uploadExerciseImageBuffer";

type RouteContext = { params: Promise<{ slug: string }> };

export async function POST(req: Request, context: RouteContext) {
  const admin = await requireAdminFromRequest(req);
  if (admin instanceof NextResponse) return admin;

  const { slug } = await context.params;

  const existing = await adminGetSharedExercise(slug);
  if (!existing) {
    return NextResponse.json({ error: "Exercise not found." }, { status: 404 });
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: "Expected multipart form data." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "file field is required." }, { status: 400 });
  }

  const rawBuffer = Buffer.from(await file.arrayBuffer());

  try {
    const { buffer, ext } = validateCatalogImageUpload(file, rawBuffer);
    const { imageUrl } = await uploadExerciseImageBuffer(slug, buffer, ext);
    const exercise = await adminPatchSharedExercise(slug, { imageUrl });
    return NextResponse.json({ exercise, imageUrl });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Image upload failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
