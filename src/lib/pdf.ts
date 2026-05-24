import type { Exercise } from "@/types/exercise";
import type { ExerciseProgram, ProgramExerciseItem, PdfStyle } from "@/types/program";
import type { ClinicSettings } from "@/types/user";
import {
  getPdfStyleConfig,
  getImageHeightMm,
  getProgramGridImageHeightMm,
  getFontSizePt,
  getLineHeightMm,
} from "@/lib/pdf-style-config";
import { DEFAULT_DISCLAIMER } from "@/types/user";
import { loadImageForPdf, type PdfImageData } from "@/lib/pdf-images";
import { handoutLabelForDisplay } from "@/lib/handout-label";
import {
  buildProgramShareUrl,
  drawDraftWatermark,
  drawShareQr,
  programNeedsDraftWatermark,
  qrDataUrlForShareUrl,
} from "@/lib/pdf-program-helpers";
import type { jsPDF } from "jspdf";

export async function generateExercisePdf(
  exercise: Exercise,
  settings: ClinicSettings,
): Promise<void> {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 16;
  const contentW = pageW - margin * 2;
  let y = margin;

  // ── Header ────────────────────────────────────────────────────────────────
  if (settings.logoUrl) {
    try {
      const img = await loadImageForPdf(settings.logoUrl);
      pdf.addImage(img.dataUrl, img.format, margin, y, 24, 24);
      y += 26;
    } catch {
      // skip logo if unavailable
    }
  }

  if (settings.clinicName) {
    pdf.setFontSize(11);
    pdf.setFont("helvetica", "bold");
    pdf.text(settings.clinicName, margin, y);
    y += 6;
  }

  if (settings.clinicianName) {
    pdf.setFontSize(9);
    pdf.setFont("helvetica", "normal");
    pdf.text(settings.clinicianName, margin, y);
    y += 5;
  }

  // ── Divider ───────────────────────────────────────────────────────────────
  pdf.setDrawColor(180);
  pdf.line(margin, y, pageW - margin, y);
  y += 6;

  // ── Exercise name ─────────────────────────────────────────────────────────
  pdf.setFontSize(16);
  pdf.setFont("helvetica", "bold");
  pdf.text(exercise.name, margin, y);
  y += 8;

  // ── Body area / style ─────────────────────────────────────────────────────
  pdf.setFontSize(9);
  pdf.setFont("helvetica", "normal");
  pdf.setTextColor(90);
  pdf.text(`${exercise.bodyArea} · ${exercise.style}`, margin, y);
  pdf.setTextColor(0);
  y += 6;

  // ── Image ─────────────────────────────────────────────────────────────────
  if (exercise.imageUrl) {
    try {
      const img = await loadImageForPdf(exercise.imageUrl);
      const maxImgH = 70;
      const box = fitImageInBoxMm(img.widthPx, img.heightPx, contentW, maxImgH);
      const ix = margin + (contentW - box.w) / 2;
      pdf.addImage(img.dataUrl, img.format, ix, y, box.w, box.h);
      y += box.h + 6;
    } catch {
      pdf.setFontSize(9);
      pdf.setTextColor(150);
      pdf.text("[Image could not be loaded]", margin, y);
      pdf.setTextColor(0);
      y += 8;
    }
  }

  // ── Prescription ──────────────────────────────────────────────────────────
  pdf.setFontSize(10);
  pdf.setFont("helvetica", "bold");
  pdf.text("Prescription", margin, y);
  y += 5;

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  const rx: [string, string][] = [
    ["Sets", exercise.sets || "—"],
    ["Reps", exercise.reps || "—"],
    ["Frequency", exercise.frequency || "—"],
  ];
  for (const [label, value] of rx) {
    pdf.setFont("helvetica", "bold");
    pdf.text(`${label}: `, margin, y);
    const labelW = pdf.getTextWidth(`${label}: `);
    pdf.setFont("helvetica", "normal");
    pdf.text(value, margin + labelW, y);
    y += 5;
  }
  y += 2;

  // ── Instructions ──────────────────────────────────────────────────────────
  if (exercise.instructions.length > 0) {
    pdf.setFontSize(10);
    pdf.setFont("helvetica", "bold");
    pdf.text("Instructions", margin, y);
    y += 5;

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    for (let i = 0; i < exercise.instructions.length; i++) {
      const lines = pdf.splitTextToSize(
        `${i + 1}. ${exercise.instructions[i]}`,
        contentW,
      );
      pdf.text(lines as string[], margin, y);
      y += (lines as string[]).length * 4.5;
    }
    y += 2;
  }

  // ── Notes ─────────────────────────────────────────────────────────────────
  if (exercise.notes.trim()) {
    pdf.setFontSize(10);
    pdf.setFont("helvetica", "bold");
    pdf.text("Notes", margin, y);
    y += 5;

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    const noteLines = pdf.splitTextToSize(exercise.notes, contentW);
    pdf.text(noteLines as string[], margin, y);
    y += (noteLines as string[]).length * 4.5 + 2;
  }

  // ── Footer disclaimer ─────────────────────────────────────────────────────
  const disclaimerBase = settings.defaultDisclaimer || DEFAULT_DISCLAIMER;
  const exercisePdfFooter = settings.pdfFooter?.trim();
  const disclaimer = exercisePdfFooter
    ? `${disclaimerBase}\n${exercisePdfFooter}`
    : disclaimerBase;
  pdf.setFontSize(7);
  pdf.setFont("helvetica", "italic");
  pdf.setTextColor(120);
  const disclaimerLines = pdf.splitTextToSize(disclaimer, contentW);
  const footerY = pageH - margin - (disclaimerLines as string[]).length * 3.5;
  pdf.setDrawColor(200);
  pdf.line(margin, footerY - 3, pageW - margin, footerY - 3);
  pdf.text(disclaimerLines as string[], margin, footerY);

  const safeName = exercise.name.replace(/\s+/g, "-").slice(0, 40) || "exercise";
  pdf.save(`${safeName}-handout.pdf`);
}

// ─── Program PDF export (two-column exercise grid) ───────────────────────────

const PROGRAM_COL_GUTTER = 5;
const PROGRAM_ROW_GAP = 4;
const PROGRAM_LINE_H = 3.35;
/** Compact grid: cap text so two rows (four exercises) fit on one A4 page. */
const GRID_MAX_INSTRUCTION_LINES = 2;
const GRID_INSTRUCTION_CHAR_LIMIT = 52;

function programColWidth(contentW: number): number {
  return (contentW - PROGRAM_COL_GUTTER) / 2;
}

/** Fit image in a box (mm) preserving aspect ratio. */
function fitImageInBoxMm(
  widthPx: number,
  heightPx: number,
  maxW: number,
  maxH: number,
): { w: number; h: number } {
  if (widthPx <= 0 || heightPx <= 0) {
    return { w: maxW, h: maxH };
  }
  const aspect = widthPx / heightPx;
  let w = maxW;
  let h = w / aspect;
  if (h > maxH) {
    h = maxH;
    w = h * aspect;
  }
  return { w, h };
}

function measureProgramExercise(
  pdf: jsPDF,
  item: ProgramExerciseItem,
  colW: number,
  imageHeightMm: number | null,
): number {
  let h = 6 + 4; // title + meta

  if (imageHeightMm != null) h += imageHeightMm + 2;

  const rxText = [
    item.sets ? `Sets: ${item.sets}` : null,
    item.reps ? `Reps: ${item.reps}` : null,
    item.frequency ? `Freq: ${item.frequency}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  if (rxText) {
    pdf.setFontSize(8);
    const rxLines = pdf.splitTextToSize(rxText, colW) as string[];
    h += rxLines.length * PROGRAM_LINE_H + 1;
  }

  if (item.instructions.length > 0) {
    h += 4;
    pdf.setFontSize(8);
    for (let i = 0; i < item.instructions.length; i++) {
      const lines = pdf.splitTextToSize(
        `${i + 1}. ${item.instructions[i]}`,
        colW,
      ) as string[];
      h += lines.length * PROGRAM_LINE_H;
    }
    h += 1;
  }

  if (item.notes?.trim()) {
    h += 4;
    pdf.setFontSize(8);
    const noteLines = pdf.splitTextToSize(item.notes.trim(), colW) as string[];
    h += noteLines.length * PROGRAM_LINE_H + 1;
  }

  const approved = (item.attachments ?? []).filter((a) => a.clinicianApproved);
  if (approved.length > 0) {
    h += 4;
    pdf.setFontSize(7);
    for (const att of approved) {
      const lines = pdf.splitTextToSize(`${att.label}`, colW) as string[];
      h += lines.length * 3;
    }
    h += 1;
  }

  return h + 2;
}

function gridInstructionLines(item: ProgramExerciseItem): string[] {
  return item.instructions
    .slice(0, GRID_MAX_INSTRUCTION_LINES)
    .map((line) => {
      const t = line.trim();
      if (t.length <= GRID_INSTRUCTION_CHAR_LIMIT) return t;
      return `${t.slice(0, GRID_INSTRUCTION_CHAR_LIMIT - 1)}…`;
    });
}

/** Compact card for two-column program handouts (~4 exercises per page). */
function measureProgramExerciseGrid(
  pdf: jsPDF,
  item: ProgramExerciseItem,
  colW: number,
  imageHeightMm: number | null,
): number {
  let h = 5 + 3; // title + meta
  if (imageHeightMm != null) h += imageHeightMm + 1.5;

  const rxText = [
    item.sets ? `Sets: ${item.sets}` : null,
    item.reps ? `Reps: ${item.reps}` : null,
    item.frequency ? `Freq: ${item.frequency}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  if (rxText) {
    pdf.setFontSize(7);
    const rxLines = pdf.splitTextToSize(rxText, colW) as string[];
    h += rxLines.length * 2.8 + 0.5;
  }

  const lines = gridInstructionLines(item);
  if (lines.length > 0) {
    pdf.setFontSize(7);
    for (const line of lines) {
      const wrapped = pdf.splitTextToSize(`• ${line}`, colW) as string[];
      h += Math.min(wrapped.length, 2) * 2.8;
    }
    h += 0.5;
  }

  return h + 1.5;
}

type ProgramImageBox = { w: number; h: number };

function drawProgramExerciseGrid(
  pdf: jsPDF,
  item: ProgramExerciseItem,
  x: number,
  y: number,
  colW: number,
  image: PdfImageData | null,
  imageBox: ProgramImageBox | null,
): void {
  let cy = y;

  pdf.setFontSize(9);
  pdf.setFont("helvetica", "bold");
  pdf.setTextColor(0);
  const titleLines = pdf.splitTextToSize(item.name, colW) as string[];
  const titleH = Math.min(titleLines.length, 2) * 3.8;
  pdf.text(titleLines.slice(0, 2), x, cy);
  cy += titleH + 0.5;

  pdf.setFontSize(7);
  pdf.setFont("helvetica", "normal");
  pdf.setTextColor(100);
  const meta = `${item.bodyArea}${item.equipment !== "None" ? ` · ${item.equipment}` : ""}`;
  pdf.text(meta, x, cy);
  pdf.setTextColor(0);
  cy += 3.2;

  if (image && imageBox) {
    const ix = x + (colW - imageBox.w) / 2;
    pdf.addImage(image.dataUrl, image.format, ix, cy, imageBox.w, imageBox.h);
    cy += imageBox.h + 1.5;
  }

  const rxText = [
    item.sets ? `${item.sets}×${item.reps || "—"}` : item.reps ? item.reps : null,
    item.frequency || null,
  ]
    .filter(Boolean)
    .join(" · ");
  if (rxText) {
    pdf.setFontSize(7);
    pdf.setFont("helvetica", "bold");
    const rxLines = pdf.splitTextToSize(rxText, colW) as string[];
    pdf.text(rxLines, x, cy);
    cy += rxLines.length * 2.8 + 0.5;
  }

  const lines = gridInstructionLines(item);
  if (lines.length > 0) {
    pdf.setFontSize(7);
    pdf.setFont("helvetica", "normal");
    for (const line of lines) {
      const wrapped = pdf.splitTextToSize(`• ${line}`, colW) as string[];
      pdf.text(wrapped.slice(0, 2), x, cy);
      cy += Math.min(wrapped.length, 2) * 2.8;
    }
  }

  pdf.setDrawColor(230);
  pdf.line(x, cy + 1, x + colW, cy + 1);
  pdf.setDrawColor(0);
}

function drawProgramExercise(
  pdf: jsPDF,
  item: ProgramExerciseItem,
  x: number,
  y: number,
  colW: number,
  image: PdfImageData | null,
  imageBox: ProgramImageBox | null,
): void {
  let cy = y;

  pdf.setFontSize(11);
  pdf.setFont("helvetica", "bold");
  pdf.setTextColor(0);
  const titleLines = pdf.splitTextToSize(item.name, colW) as string[];
  pdf.text(titleLines, x, cy);
  cy += titleLines.length * 4.5 + 1;

  pdf.setFontSize(8);
  pdf.setFont("helvetica", "normal");
  pdf.setTextColor(90);
  const meta = `${item.bodyArea}${item.equipment !== "None" ? ` · ${item.equipment}` : ""}`;
  pdf.text(meta, x, cy);
  pdf.setTextColor(0);
  cy += 4;

  if (image && imageBox) {
    const ix = x + (colW - imageBox.w) / 2;
    pdf.addImage(image.dataUrl, image.format, ix, cy, imageBox.w, imageBox.h);
    cy += imageBox.h + 2;
  } else if (item.imageUrl) {
    pdf.setFontSize(7);
    pdf.setTextColor(150);
    pdf.text("[Image unavailable]", x, cy);
    pdf.setTextColor(0);
    cy += 4;
  }

  const rxText = [
    item.sets ? `Sets: ${item.sets}` : null,
    item.reps ? `Reps: ${item.reps}` : null,
    item.frequency ? `Freq: ${item.frequency}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  if (rxText) {
    pdf.setFontSize(8);
    pdf.setFont("helvetica", "normal");
    const rxLines = pdf.splitTextToSize(rxText, colW) as string[];
    pdf.text(rxLines, x, cy);
    cy += rxLines.length * PROGRAM_LINE_H + 1;
  }

  if (item.instructions.length > 0) {
    pdf.setFontSize(8);
    pdf.setFont("helvetica", "bold");
    pdf.text("Instructions", x, cy);
    cy += 4;
    pdf.setFont("helvetica", "normal");
    for (let i = 0; i < item.instructions.length; i++) {
      const lines = pdf.splitTextToSize(
        `${i + 1}. ${item.instructions[i]}`,
        colW,
      ) as string[];
      pdf.text(lines, x, cy);
      cy += lines.length * PROGRAM_LINE_H;
    }
    cy += 1;
  }

  if (item.notes?.trim()) {
    pdf.setFontSize(8);
    pdf.setFont("helvetica", "bold");
    pdf.text("Notes", x, cy);
    cy += 4;
    pdf.setFont("helvetica", "normal");
    const noteLines = pdf.splitTextToSize(item.notes.trim(), colW) as string[];
    pdf.text(noteLines, x, cy);
    cy += noteLines.length * PROGRAM_LINE_H + 1;
  }

  const approved = (item.attachments ?? []).filter((a) => a.clinicianApproved);
  if (approved.length > 0) {
    pdf.setFontSize(7);
    pdf.setFont("helvetica", "bold");
    pdf.text("Links", x, cy);
    cy += 3.5;
    pdf.setFont("helvetica", "normal");
    pdf.setTextColor(60);
    for (const att of approved) {
      const lines = pdf.splitTextToSize(att.label, colW) as string[];
      pdf.text(lines, x, cy);
      cy += lines.length * 3;
    }
    pdf.setTextColor(0);
  }

  pdf.setDrawColor(220);
  pdf.line(x, cy + 2, x + colW, cy + 2);
  pdf.setDrawColor(0);
}

export type ProgramPdfOptions = {
  program: ExerciseProgram;
  clinicSettings: ClinicSettings;
  pdfStyle?: PdfStyle;
  /** Include QR when program has active share link. */
  includeShareQr?: boolean;
  shareBaseOrigin?: string;
  /** Override handout label on PDF (batch export ephemeral labels). */
  handoutLabelOverride?: string;
};

export async function buildProgramPdfDocument(
  opts: ProgramPdfOptions,
): Promise<jsPDF> {
  const { program, clinicSettings, pdfStyle, includeShareQr, shareBaseOrigin, handoutLabelOverride } =
    opts;
  const style =
    pdfStyle ?? program.pdfStyle ?? clinicSettings.defaultPdfStyle ?? "sketch_notebook";
  const styleConfig = getPdfStyleConfig(style);
  const imgMaxH = getImageHeightMm(styleConfig.imageScale);
  const gridImgMaxH = getProgramGridImageHeightMm(styleConfig.imageScale);
  const lineH = getLineHeightMm(styleConfig.density);
  const useColumns =
    styleConfig.columns === 2 && !styleConfig.pageBreakPerExercise;
  const pageBreakPerExercise = styleConfig.pageBreakPerExercise;
  const densityPad = styleConfig.density === "comfortable" ? 1.25 : styleConfig.density === "compact" ? 0.75 : 1;
  const showWatermark = programNeedsDraftWatermark(program);

  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = styleConfig.marginMm;
  const contentW = pageW - margin * 2;
  const disclaimer = clinicSettings.defaultDisclaimer || DEFAULT_DISCLAIMER;
  const pdfFooter = clinicSettings.pdfFooter?.trim();
  const fullFooterText = pdfFooter ? `${disclaimer}\n${pdfFooter}` : disclaimer;
  const disclaimerLines = pdf.splitTextToSize(fullFooterText, contentW) as string[];
  const qrReserve =
    includeShareQr && program.shareEnabled && program.shareToken ? 28 : 0;
  const bottomLimit = pageH - margin - disclaimerLines.length * lineH - 6 - qrReserve;

  let qrImage: string | null = null;
  if (qrReserve > 0 && program.shareToken) {
    const url = buildProgramShareUrl(program.shareToken, shareBaseOrigin);
    qrImage = await qrDataUrlForShareUrl(url);
  }

  // Monochrome: greyscale palette for text
  const textGrey = style === "minimal_monochrome" ? 60 : 90;

  function drawFooter() {
    pdf.setFontSize(getFontSizePt(styleConfig.fontScale, 7));
    pdf.setFont("helvetica", "italic");
    pdf.setTextColor(120);
    const footerY = pageH - margin - disclaimerLines.length * lineH;
    pdf.setDrawColor(style === "minimal_monochrome" ? 100 : 200);
    pdf.line(margin, footerY - 3, pageW - margin, footerY - 3);
    const footerTextW = qrImage ? contentW - 26 : contentW;
    pdf.text(
      pdf.splitTextToSize(fullFooterText, footerTextW) as string[],
      margin,
      footerY,
    );
    if (qrImage) {
      drawShareQr(pdf, qrImage, pageW, pageH, margin);
    }
    pdf.setTextColor(0);
    pdf.setDrawColor(0);
    if (showWatermark) drawDraftWatermark(pdf);
  }

  function newContentPage() {
    drawFooter();
    pdf.addPage();
    if (showWatermark) drawDraftWatermark(pdf);
  }

  // Sketch notebook: subtle ruled lines in header area
  if (style === "sketch_notebook") {
    pdf.setDrawColor(230);
    pdf.setLineWidth(0.15);
    for (let ry = 22; ry < 80; ry += 6) {
      pdf.line(margin, ry, pageW - margin, ry);
    }
    pdf.setLineWidth(0.2);
    pdf.setDrawColor(0);
  }

  let y = margin;

  // ── Clinic header ───────────────────────────────────────────────────────────
  if (clinicSettings.logoUrl) {
    try {
      const img = await loadImageForPdf(clinicSettings.logoUrl);
      pdf.addImage(img.dataUrl, img.format, margin, y, 24, 24);
      y += 26;
    } catch {
      // skip logo if unavailable
    }
  }

  if (clinicSettings.clinicName) {
    pdf.setFontSize(getFontSizePt(styleConfig.fontScale, 11));
    pdf.setFont("helvetica", "bold");
    pdf.text(clinicSettings.clinicName, margin, y);
    y += 6;
  }

  if (clinicSettings.clinicianName) {
    pdf.setFontSize(getFontSizePt(styleConfig.fontScale, 9));
    pdf.setFont("helvetica", "normal");
    pdf.text(clinicSettings.clinicianName, margin, y);
    y += 5;
  }

  pdf.setDrawColor(style === "minimal_monochrome" ? 80 : 180);
  pdf.line(margin, y, pageW - margin, y);
  pdf.setDrawColor(0);
  y += 6;

  // ── Program title ─────────────────────────────────────────────────────────
  pdf.setFontSize(getFontSizePt(styleConfig.fontScale, 18));
  pdf.setFont("helvetica", "bold");
  pdf.text(program.title, margin, y);
  y += 9 * densityPad;

  const meta = program.metadata;
  const contextParts: string[] = [];
  const handoutLabel =
    handoutLabelOverride ??
    handoutLabelForDisplay(program.patientLabel, clinicSettings.omitHandoutLabelOnShare, false);
  if (handoutLabel) contextParts.push(handoutLabel);
  if (meta?.focus) contextParts.push(meta.focus);
  if (meta?.phase) contextParts.push(meta.phase);
  if (contextParts.length > 0) {
    pdf.setFontSize(getFontSizePt(styleConfig.fontScale, 10));
    pdf.setFont("helvetica", "normal");
    pdf.setTextColor(textGrey);
    pdf.text(contextParts.join(" · "), margin, y);
    pdf.setTextColor(0);
    y += 6;
  }

  const sortedItems = [...program.items].sort((a, b) => a.order - b.order);
  pdf.setFontSize(getFontSizePt(styleConfig.fontScale, 9));
  pdf.setFont("helvetica", "normal");
  pdf.setTextColor(120);
  pdf.text(`${sortedItems.length} exercise${sortedItems.length !== 1 ? "s" : ""}`, margin, y);
  pdf.setTextColor(0);
  y += 8;

  if (showWatermark) drawDraftWatermark(pdf);

  if (useColumns) {
    // ── Two-column layout ──────────────────────────────────────────────────
    const colW = programColWidth(contentW);
    const colX = [margin, margin + colW + PROGRAM_COL_GUTTER] as const;

    let lastSection: string | undefined = undefined;

    // Preload images and measure row heights
    const prepared = await Promise.all(
      sortedItems.map(async (item) => {
        let image: PdfImageData | null = null;
        let imageBox: ProgramImageBox | null = null;
        if (item.imageUrl) {
          try {
            image = await loadImageForPdf(item.imageUrl);
            imageBox = fitImageInBoxMm(image.widthPx, image.heightPx, colW, gridImgMaxH);
          } catch {
            image = null;
          }
        }
        const heightMm = measureProgramExerciseGrid(pdf, item, colW, imageBox?.h ?? null);
        return { item, image, imageBox, heightMm };
      }),
    );

    type RowPair = [(typeof prepared)[0] | undefined, (typeof prepared)[0] | undefined];
    const rows: RowPair[] = [];
    for (let i = 0; i < prepared.length; i += 2) {
      rows.push([prepared[i], prepared[i + 1]]);
    }

    for (const [left, right] of rows) {
      // Section heading if changed
      const section = left?.item.section;
      if (section && section !== lastSection) {
        const headingH = 8;
        if (y + headingH > bottomLimit) {
          newContentPage();
          y = margin;
        }
        pdf.setFontSize(getFontSizePt(styleConfig.fontScale, 9));
        pdf.setFont("helvetica", "bold");
        pdf.setTextColor(textGrey);
        pdf.text(section.toUpperCase(), margin, y);
        pdf.setTextColor(0);
        y += headingH;
        lastSection = section;
      }

      const rowHeight = Math.max(left?.heightMm ?? 0, right?.heightMm ?? 0);

      if (y + rowHeight > bottomLimit) {
        newContentPage();
        y = margin;
      }

      const rowY = y;
      if (left) {
        drawProgramExerciseGrid(pdf, left.item, colX[0], rowY, colW, left.image, left.imageBox);
      }
      if (right) {
        drawProgramExerciseGrid(pdf, right.item, colX[1], rowY, colW, right.image, right.imageBox);
      }

      y = rowY + rowHeight + PROGRAM_ROW_GAP * densityPad;
    }
  } else {
    // ── Single-column layout (patient_friendly) ────────────────────────────
    const colW = contentW;
    let lastSection: string | undefined = undefined;

    const prepared = await Promise.all(
      sortedItems.map(async (item) => {
        let image: PdfImageData | null = null;
        let imageBox: ProgramImageBox | null = null;
        if (item.imageUrl) {
          try {
            image = await loadImageForPdf(item.imageUrl);
            imageBox = fitImageInBoxMm(image.widthPx, image.heightPx, colW, imgMaxH);
          } catch {
            image = null;
          }
        }
        const heightMm = measureProgramExercise(pdf, item, colW, imageBox?.h ?? null);
        return { item, image, imageBox, heightMm };
      }),
    );

    for (let ei = 0; ei < prepared.length; ei++) {
      const entry = prepared[ei]!;
      if (pageBreakPerExercise && ei > 0) {
        newContentPage();
        y = margin;
        lastSection = undefined;
      }

      const section = entry.item.section;
      if (section && section !== lastSection) {
        const headingH = 8;
        if (y + headingH > bottomLimit) {
          newContentPage();
          y = margin;
        }
        pdf.setFontSize(getFontSizePt(styleConfig.fontScale, 9));
        pdf.setFont("helvetica", "bold");
        pdf.setTextColor(textGrey);
        pdf.text(section.toUpperCase(), margin, y);
        pdf.setTextColor(0);
        y += headingH;
        lastSection = section;
      }

      if (y + entry.heightMm > bottomLimit) {
        newContentPage();
        y = margin;
      }
      drawProgramExercise(pdf, entry.item, margin, y, colW, entry.image, entry.imageBox);
      y += entry.heightMm + PROGRAM_ROW_GAP * densityPad;
    }
  }

  drawFooter();
  return pdf;
}

export async function generateProgramPdfBlob(opts: ProgramPdfOptions): Promise<Blob> {
  const pdf = await buildProgramPdfDocument({
    ...opts,
    includeShareQr:
      opts.includeShareQr ??
      Boolean(opts.program.shareEnabled && opts.program.shareToken),
  });
  return pdf.output("blob");
}

export async function generateProgramPdf(opts: ProgramPdfOptions): Promise<void> {
  const pdf = await buildProgramPdfDocument({
    ...opts,
    includeShareQr:
      opts.includeShareQr ??
      Boolean(opts.program.shareEnabled && opts.program.shareToken),
  });
  const safeName = opts.program.title.replace(/\s+/g, "-").slice(0, 40) || "program";
  pdf.save(`${safeName}-program.pdf`);
}
