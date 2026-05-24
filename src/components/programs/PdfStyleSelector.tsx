import type { PdfStyle } from "@/types/program";
import { PDF_STYLE_CONFIG } from "@/lib/pdf-style-config";

type Props = {
  selected: PdfStyle;
  onChange: (style: PdfStyle) => void;
};

const STYLES: PdfStyle[] = [
  "clinical_clean",
  "sketch_notebook",
  "patient_friendly",
  "minimal_monochrome",
];

export function PdfStyleSelector({ selected, onChange }: Props) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {STYLES.map((style) => {
        const config = PDF_STYLE_CONFIG[style];
        const isSelected = selected === style;
        return (
          <button
            key={style}
            type="button"
            onClick={() => onChange(style)}
            className={`rounded-lg border p-2.5 text-left transition ${
              isSelected
                ? "border-accent bg-accent/5 ring-1 ring-accent/30"
                : "border-border bg-paper hover:border-accent/40 hover:bg-accent/5"
            }`}
          >
            <span className={`block text-xs font-medium leading-snug ${isSelected ? "text-accent" : "text-ink"}`}>
              {config.label}
            </span>
            <span className="block text-[10px] text-ink-muted leading-snug mt-0.5">
              {config.description}
            </span>
          </button>
        );
      })}
    </div>
  );
}
