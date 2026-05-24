import type { PdfStyle } from "@/types/program";

export type PdfStyleConfig = {
  label: string;
  description: string;
  linedBackground: boolean;
  imageScale: "small" | "medium" | "large";
  fontScale: "small" | "medium" | "large";
  density: "compact" | "standard" | "comfortable";
  columns: 1 | 2;
  /** Force a new page before each exercise (print handouts). */
  pageBreakPerExercise: boolean;
  /** Outer margin in mm for PDF layout. */
  marginMm: number;
};

export const PDF_STYLE_CONFIG = {
  clinical_clean: {
    label: "Clinical clean",
    description: "Structured, professional clinic handout.",
    linedBackground: false,
    imageScale: "medium",
    fontScale: "medium",
    density: "compact",
    columns: 2,
    pageBreakPerExercise: false,
    marginMm: 16,
  },
  sketch_notebook: {
    label: "Sketch notebook",
    description: "Matches the MoveSketch paper style.",
    linedBackground: true,
    imageScale: "medium",
    fontScale: "medium",
    density: "compact",
    columns: 2,
    pageBreakPerExercise: false,
    marginMm: 16,
  },
  patient_friendly: {
    label: "Patient friendly",
    description: "Larger images and simpler spacing.",
    linedBackground: false,
    imageScale: "large",
    fontScale: "large",
    density: "comfortable",
    columns: 1,
    pageBreakPerExercise: true,
    marginMm: 16,
  },
  minimal_monochrome: {
    label: "Minimal monochrome",
    description: "Compact black-and-white print layout.",
    linedBackground: false,
    imageScale: "small",
    fontScale: "small",
    density: "compact",
    columns: 2,
    pageBreakPerExercise: false,
    marginMm: 16,
  },
  print_a4: {
    label: "Print A4",
    description: "One exercise per page — optimised for clinic printers.",
    linedBackground: false,
    imageScale: "medium",
    fontScale: "medium",
    density: "standard",
    columns: 1,
    pageBreakPerExercise: true,
    marginMm: 18,
  },
} satisfies Record<PdfStyle, PdfStyleConfig>;

export function getPdfStyleConfig(style: PdfStyle): PdfStyleConfig {
  return PDF_STYLE_CONFIG[style];
}

// Numeric multipliers used by the PDF renderer
export function getImageHeightMm(imageScale: PdfStyleConfig["imageScale"]): number {
  return imageScale === "large" ? 60 : imageScale === "small" ? 30 : 45;
}

/** Max illustration height in two-column program grid (readable size, ~4 per page). */
export function getProgramGridImageHeightMm(
  imageScale: PdfStyleConfig["imageScale"],
): number {
  return imageScale === "large" ? 48 : imageScale === "small" ? 36 : 42;
}

export function getFontSizePt(
  fontScale: PdfStyleConfig["fontScale"],
  base: number,
): number {
  const factor = fontScale === "large" ? 1.25 : fontScale === "small" ? 0.85 : 1;
  return base * factor;
}

export function getLineHeightMm(density: PdfStyleConfig["density"]): number {
  return density === "compact" ? 3 : density === "comfortable" ? 4.5 : 3.5;
}
