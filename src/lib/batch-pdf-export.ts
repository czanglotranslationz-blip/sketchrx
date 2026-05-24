import JSZip from "jszip";
import type { ExerciseProgram } from "@/types/program";
import type { ClinicSettings } from "@/types/user";
import { generateProgramPdfBlob } from "@/lib/pdf";
import { validateHandoutLabel } from "@/lib/handout-label";

export type BatchExportItem = {
  program: ExerciseProgram;
  /** Ephemeral label for PDF only — not saved to Firestore. */
  ephemeralLabel?: string;
  /** When true, no handout label on this PDF. */
  omitLabel?: boolean;
};

function slugFilename(title: string): string {
  const base = title.replace(/\s+/g, "-").replace(/[^\w.-]/g, "").slice(0, 48);
  return `${base || "program"}.pdf`;
}

export async function exportProgramsAsZip(
  items: BatchExportItem[],
  clinicSettings: ClinicSettings,
  shareBaseOrigin?: string,
): Promise<Blob> {
  const zip = new JSZip();

  for (const { program, ephemeralLabel, omitLabel } of items) {
    let handoutLabelOverride: string | undefined;
    if (!omitLabel && ephemeralLabel?.trim()) {
      const v = validateHandoutLabel(ephemeralLabel);
      if (v.ok && v.normalized) handoutLabelOverride = v.normalized;
    }

    const blob = await generateProgramPdfBlob({
      program,
      clinicSettings,
      handoutLabelOverride,
      shareBaseOrigin,
      includeShareQr: Boolean(program.shareEnabled && program.shareToken),
    });
    zip.file(slugFilename(program.title), blob);
  }

  return zip.generateAsync({ type: "blob" });
}

export function downloadZipBlob(blob: Blob, filename = "handouts.zip"): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
