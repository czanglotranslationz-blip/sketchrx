"use client";

import type { PdfStyle } from "@/types/program";
import { SettingsCard } from "./SettingsCard";
import { PdfStyleSelector } from "./PdfStyleSelector";

type Props = {
  defaultPdfStyle: PdfStyle;
  defaultSets: string;
  defaultReps: string;
  defaultFrequency: string;
  defaultDisclaimer: string;
  onPdfStyle: (v: PdfStyle) => void;
  onSets: (v: string) => void;
  onReps: (v: string) => void;
  onFrequency: (v: string) => void;
  onDisclaimer: (v: string) => void;
};

const inputClass =
  "w-full rounded-xl border border-border px-3 py-2 text-base sm:text-sm bg-white outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 transition min-h-11";

export function PdfDefaultsCard({
  defaultPdfStyle,
  defaultSets,
  defaultReps,
  defaultFrequency,
  defaultDisclaimer,
  onPdfStyle,
  onSets,
  onReps,
  onFrequency,
  onDisclaimer,
}: Props) {
  return (
    <SettingsCard
      title="PDF defaults"
      subtitle="Set the default layout and clinical wording for exported programs."
      footer={
        <p className="text-xs text-ink-muted">
          AI-generated content should be reviewed by a qualified clinician before sharing.
        </p>
      }
    >
      <div className="space-y-6">
        <PdfStyleSelector
          label="Default PDF style"
          value={defaultPdfStyle}
          onChange={onPdfStyle}
        />

        <div>
          <p className="text-sm font-medium text-ink mb-3">Default dosage</p>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="defaultSets" className="block text-xs text-ink-muted mb-1.5">
                Sets
              </label>
              <input
                id="defaultSets"
                type="text"
                value={defaultSets}
                onChange={(e) => onSets(e.target.value)}
                className={inputClass}
                placeholder="3"
              />
            </div>
            <div>
              <label htmlFor="defaultReps" className="block text-xs text-ink-muted mb-1.5">
                Reps
              </label>
              <input
                id="defaultReps"
                type="text"
                value={defaultReps}
                onChange={(e) => onReps(e.target.value)}
                className={inputClass}
                placeholder="10–12"
              />
            </div>
            <div>
              <label htmlFor="defaultFrequency" className="block text-xs text-ink-muted mb-1.5">
                Frequency
              </label>
              <input
                id="defaultFrequency"
                type="text"
                value={defaultFrequency}
                onChange={(e) => onFrequency(e.target.value)}
                className={inputClass}
                placeholder="Daily"
              />
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="defaultDisclaimer" className="block text-sm font-medium text-ink mb-1.5">
            Default disclaimer
          </label>
          <textarea
            id="defaultDisclaimer"
            value={defaultDisclaimer}
            onChange={(e) => onDisclaimer(e.target.value)}
            rows={3}
            className={`${inputClass} resize-y`}
          />
          <p className="mt-1 text-xs text-ink-muted">
            Appears in the footer of every exported PDF and shared program page.
          </p>
        </div>
      </div>
    </SettingsCard>
  );
}
