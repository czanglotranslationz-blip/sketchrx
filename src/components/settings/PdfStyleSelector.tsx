"use client";

import type { PdfStyle } from "@/types/program";
import { PDF_STYLE_CONFIG } from "@/lib/pdf-style-config";

type Props = {
  value: PdfStyle;
  onChange: (style: PdfStyle) => void;
  label?: string;
};

const STYLES: PdfStyle[] = [
  "clinical_clean",
  "sketch_notebook",
  "patient_friendly",
  "minimal_monochrome",
];

export function PdfStyleSelector({ value, onChange, label }: Props) {
  return (
    <div>
      {label && (
        <p id="pdf-style-label" className="text-sm font-medium text-ink mb-3">
          {label}
        </p>
      )}
      <div
        role="radiogroup"
        aria-labelledby={label ? "pdf-style-label" : undefined}
        className="grid grid-cols-1 sm:grid-cols-2 gap-2"
      >
        {STYLES.map((style) => {
          const config = PDF_STYLE_CONFIG[style];
          const selected = style === value;
          return (
            <button
              key={style}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(style)}
              className={`rounded-xl border px-4 py-3 text-left transition-colors focus:outline-none focus:ring-2 focus:ring-accent/40 min-h-[44px] ${
                selected
                  ? "border-accent bg-accent/5 text-ink"
                  : "border-border bg-white hover:border-accent/40 hover:bg-paper-elevated text-ink"
              }`}
            >
              <span className={`block text-sm font-medium ${selected ? "text-accent" : "text-ink"}`}>
                {config.label}
              </span>
              <span className="block text-xs text-ink-muted mt-0.5">
                {config.description}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
