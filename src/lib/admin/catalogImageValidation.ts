const MAX_BYTES = 5 * 1024 * 1024;

const ALLOWED_EXT = new Set(["png", "jpg", "jpeg", "webp"]);

const MIME_TO_EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

export type ValidatedCatalogImage = { buffer: Buffer; ext: string };

export function validateCatalogImageUpload(
  file: File,
  buffer: Buffer,
): ValidatedCatalogImage {
  if (buffer.length > MAX_BYTES) {
    throw new Error("Image must be 5 MB or smaller.");
  }

  const nameExt = (file.name.split(".").pop() ?? "").toLowerCase();
  const mimeExt = MIME_TO_EXT[file.type] ?? "";
  const ext = (ALLOWED_EXT.has(nameExt) ? nameExt : mimeExt) || "png";

  if (!ALLOWED_EXT.has(ext)) {
    throw new Error("Only PNG, JPEG, and WebP images are allowed.");
  }

  if (file.type && !file.type.startsWith("image/")) {
    throw new Error("File must be an image.");
  }

  return { buffer, ext: ext === "jpeg" ? "jpg" : ext };
}
