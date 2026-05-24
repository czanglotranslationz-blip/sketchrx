import { getBytes, ref } from "firebase/storage";
import { getFirebaseStorage } from "@/lib/firebase";

export type PdfImageFormat = "PNG" | "JPEG" | "WEBP";

export type PdfImageData = {
  dataUrl: string;
  format: PdfImageFormat;
  widthPx: number;
  heightPx: number;
};

/** Read intrinsic pixel size from a data URL (browser PDF export). */
export function getImageDimensionsFromDataUrl(
  dataUrl: string,
): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    if (typeof Image === "undefined") {
      reject(new Error("Image dimensions unavailable in this environment"));
      return;
    }
    const img = new Image();
    img.onload = () => {
      const width = img.naturalWidth || img.width;
      const height = img.naturalHeight || img.height;
      if (width > 0 && height > 0) {
        resolve({ width, height });
      } else {
        reject(new Error("Invalid image dimensions"));
      }
    };
    img.onerror = () => reject(new Error("Failed to read image dimensions"));
    img.src = dataUrl;
  });
}

async function withDimensions(
  dataUrl: string,
  format: PdfImageFormat,
): Promise<PdfImageData> {
  const { width, height } = await getImageDimensionsFromDataUrl(dataUrl);
  return { dataUrl, format, widthPx: width, heightPx: height };
}

/** Decode object path from a Firebase Storage download URL. */
export function parseFirebaseStorageObjectPath(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (!parsed.hostname.includes("firebasestorage.googleapis.com")) {
      return null;
    }
    const match = parsed.pathname.match(/\/o\/(.+)$/);
    if (!match?.[1]) return null;
    return decodeURIComponent(match[1]);
  } catch {
    return null;
  }
}

function formatFromMime(mime: string): PdfImageFormat | null {
  const normalized = mime.toLowerCase();
  if (normalized === "png") return "PNG";
  if (normalized === "jpeg" || normalized === "jpg") return "JPEG";
  if (normalized === "webp") return "WEBP";
  return null;
}

function formatFromPath(pathOrUrl: string): PdfImageFormat | null {
  const lower = pathOrUrl.toLowerCase();
  if (lower.includes(".png")) return "PNG";
  if (lower.includes(".jpg") || lower.includes(".jpeg")) return "JPEG";
  if (lower.includes(".webp")) return "WEBP";
  return null;
}

function formatFromBytes(bytes: Uint8Array): PdfImageFormat {
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return "PNG";
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "JPEG";
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "WEBP";
  }
  return "PNG";
}

function bytesToDataUrl(bytes: Uint8Array, mime: string): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return `data:${mime};base64,${btoa(binary)}`;
}

function mimeForFormat(format: PdfImageFormat): string {
  switch (format) {
    case "JPEG":
      return "image/jpeg";
    case "WEBP":
      return "image/webp";
    default:
      return "image/png";
  }
}

function parseDataUrl(url: string): { dataUrl: string; format: PdfImageFormat } | null {
  const match = url.match(/^data:image\/([\w+.-]+);base64,(.+)$/i);
  if (!match) return null;
  const format = formatFromMime(match[1] ?? "");
  if (!format) return null;
  return { dataUrl: url, format };
}

async function loadViaFirebaseStorage(objectPath: string): Promise<PdfImageData> {
  const storage = getFirebaseStorage();
  if (!storage) {
    throw new Error("Firebase Storage is not configured");
  }
  const raw = await getBytes(ref(storage, objectPath));
  const bytes = raw instanceof Uint8Array ? raw : new Uint8Array(raw);
  const format =
    formatFromPath(objectPath) ?? formatFromBytes(bytes);
  const dataUrl = bytesToDataUrl(bytes, mimeForFormat(format));
  return withDimensions(dataUrl, format);
}

async function loadViaFetch(url: string): Promise<PdfImageData> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buf = await res.arrayBuffer();
  const bytes = new Uint8Array(buf);
  const contentType = res.headers.get("content-type") ?? "";
  const mimeMatch = contentType.match(/image\/([\w+.-]+)/i);
  const format =
    (mimeMatch ? formatFromMime(mimeMatch[1] ?? "") : null) ??
    formatFromPath(url) ??
    formatFromBytes(bytes);
  const dataUrl = bytesToDataUrl(bytes, mimeForFormat(format));
  return withDimensions(dataUrl, format);
}

/**
 * Loads an image for jsPDF embedding. Uses the Firebase SDK (authenticated)
 * for Storage URLs to avoid browser CORS limits on fetch().
 */
export async function loadImageForPdf(url: string): Promise<PdfImageData> {
  const trimmed = url.trim();
  if (!trimmed) {
    throw new Error("Empty image URL");
  }

  const parsed = parseDataUrl(trimmed);
  if (parsed) return withDimensions(parsed.dataUrl, parsed.format);

  const storagePath = parseFirebaseStorageObjectPath(trimmed);
  if (storagePath) {
    try {
      return await loadViaFirebaseStorage(storagePath);
    } catch (sdkErr) {
      console.warn("[pdf] Firebase getBytes failed, trying fetch:", sdkErr);
    }
  }

  return loadViaFetch(trimmed);
}
