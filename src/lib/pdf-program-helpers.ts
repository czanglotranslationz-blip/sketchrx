import type { jsPDF } from "jspdf";
import type { ExerciseProgram } from "@/types/program";

const DRAFT_WATERMARK = "DRAFT — For clinician review only";

export function programNeedsDraftWatermark(program: ExerciseProgram): boolean {
  const s = program.status;
  return s !== "approved" && s !== "shared";
}

export function drawDraftWatermark(pdf: jsPDF): void {
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  pdf.setFontSize(20);
  pdf.setFont("helvetica", "bold");
  pdf.setTextColor(210, 210, 210);
  pdf.text(DRAFT_WATERMARK, pageW / 2, pageH / 2, {
    align: "center",
    angle: 35,
  });
  pdf.setTextColor(0);
}

export async function qrDataUrlForShareUrl(shareUrl: string): Promise<string> {
  const QRCode = await import("qrcode");
  return QRCode.toDataURL(shareUrl, { margin: 1, width: 200, errorCorrectionLevel: "M" });
}

export function drawShareQr(
  pdf: jsPDF,
  dataUrl: string,
  pageW: number,
  pageH: number,
  margin: number,
  sizeMm = 22,
): void {
  const x = pageW - margin - sizeMm;
  const y = pageH - margin - sizeMm - 4;
  pdf.addImage(dataUrl, "PNG", x, y, sizeMm, sizeMm);
  pdf.setFontSize(6);
  pdf.setFont("helvetica", "normal");
  pdf.setTextColor(100);
  pdf.text("Scan for handout", x, y + sizeMm + 3, { maxWidth: sizeMm });
  pdf.setTextColor(0);
}

export function buildProgramShareUrl(
  shareToken: string,
  baseOrigin?: string,
): string {
  const origin =
    baseOrigin ??
    (typeof window !== "undefined" ? window.location.origin : "https://movesketch.app");
  return `${origin.replace(/\/$/, "")}/share/${shareToken}`;
}
