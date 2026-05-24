import type { ExerciseProgram } from "@/types/program";
import type { ClinicSettings } from "@/types/user";
import { ProgramHandoutContent } from "./ProgramHandoutContent";

type Props = {
  program: ExerciseProgram;
  clinicSettings: ClinicSettings;
  onFullPreview: () => void;
};

export function ProgramPreviewPanel({ program, clinicSettings, onFullPreview }: Props) {
  const style = program.pdfStyle ?? "sketch_notebook";

  return (
    <div className="paper-stack rounded-xl">
    <div className="rounded-xl overflow-hidden border border-border bg-[#fffdf7] p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-ink uppercase tracking-wider">Preview</p>
        <button
          type="button"
          onClick={onFullPreview}
          className="text-xs font-medium text-accent hover:underline shrink-0"
        >
          Full preview →
        </button>
      </div>

      {/* A4-proportioned preview pane */}
      <div className="relative w-full overflow-hidden rounded border border-border bg-[#fffdf7] shadow-sm"
        style={{ aspectRatio: "1 / 1.414" }}
      >
        {/* Scaled-down content — positioned at top so first page is visible */}
        <div className="absolute inset-0 overflow-hidden">
          <div
            style={{
              width: "794px",
              transform: "scale(0.28)",
              transformOrigin: "top left",
            }}
          >
            <ProgramHandoutContent
              program={program}
              clinicSettings={clinicSettings}
              pdfStyle={style}
              preview
            />
          </div>
        </div>

        {/* Page count hint */}
        {program.items.length > 6 && (
          <div className="absolute bottom-2 right-2 bg-black/40 text-white text-[9px] rounded px-1.5 py-0.5 font-mono">
            + more
          </div>
        )}
      </div>

      <p className="text-[10px] text-ink-muted text-center font-mono">
        Approximate preview · style: {style.replace("_", " ")}
      </p>
    </div>
    </div>
  );
}
