"use client";

import { useRef } from "react";
import { SettingsCard } from "./SettingsCard";

const BRAND_COLOR_PRESETS = [
  { label: "Ink", value: "#111827" },
  { label: "Slate", value: "#475569" },
  { label: "Teal", value: "#0d9488" },
  { label: "Sage", value: "#4d7c5f" },
  { label: "Navy", value: "#1e3a5f" },
  { label: "Rust", value: "#9a3412" },
];

type Props = {
  clinicName: string;
  clinicianName: string;
  logoUrl: string | undefined;
  logoPreview: string | undefined;
  brandColor: string;
  pdfFooter: string;
  onClinicName: (v: string) => void;
  onClinicianName: (v: string) => void;
  onLogoChange: (file: File) => void;
  onLogoRemove: () => void;
  onBrandColor: (v: string) => void;
  onPdfFooter: (v: string) => void;
};

const inputClass =
  "w-full rounded-xl border border-border px-3 py-2 text-base sm:text-sm bg-white outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 transition min-h-11";

export function BrandingSettingsCard({
  clinicName,
  clinicianName,
  logoUrl,
  logoPreview,
  brandColor,
  pdfFooter,
  onClinicName,
  onClinicianName,
  onLogoChange,
  onLogoRemove,
  onBrandColor,
  onPdfFooter,
}: Props) {
  const fileRef = useRef<HTMLInputElement>(null);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) onLogoChange(file);
  }

  return (
    <SettingsCard
      title="Branding"
      subtitle="Used on exported PDFs and shared program pages."
      footer={
        <p className="text-xs text-ink-muted">
          Do not include sensitive patient information in shared templates or default footers.
        </p>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: text fields */}
        <div className="space-y-4">
          <div>
            <label htmlFor="clinicName" className="block text-sm font-medium text-ink mb-1.5">
              Clinic name
            </label>
            <input
              id="clinicName"
              type="text"
              value={clinicName}
              onChange={(e) => onClinicName(e.target.value)}
              className={inputClass}
              placeholder="Your clinic name"
            />
          </div>

          <div>
            <label htmlFor="clinicianName" className="block text-sm font-medium text-ink mb-1.5">
              Clinician name
            </label>
            <input
              id="clinicianName"
              type="text"
              value={clinicianName}
              onChange={(e) => onClinicianName(e.target.value)}
              className={inputClass}
              placeholder="e.g. Dr. Jane Smith"
            />
          </div>

          <div>
            <label htmlFor="pdfFooter" className="block text-sm font-medium text-ink mb-1.5">
              PDF footer
            </label>
            <textarea
              id="pdfFooter"
              value={pdfFooter}
              onChange={(e) => onPdfFooter(e.target.value)}
              rows={2}
              className={`${inputClass} resize-y`}
              placeholder="Created with MoveSketch. Review all exercises with your clinician."
            />
          </div>

          <div>
            <p className="text-sm font-medium text-ink mb-2">Brand colour</p>
            <div className="flex flex-wrap gap-2 items-center">
              {BRAND_COLOR_PRESETS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  aria-label={preset.label}
                  onClick={() => onBrandColor(preset.value)}
                  className={`h-7 w-7 rounded-full border-2 transition-transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-accent/40 ${
                    brandColor === preset.value ? "border-ink scale-110" : "border-transparent"
                  }`}
                  style={{ backgroundColor: preset.value }}
                  title={preset.label}
                />
              ))}
              <label className="flex items-center gap-1.5 text-xs text-ink-muted cursor-pointer">
                <input
                  type="color"
                  value={brandColor}
                  onChange={(e) => onBrandColor(e.target.value)}
                  className="h-7 w-7 cursor-pointer rounded border border-border"
                  aria-label="Custom brand colour"
                />
                Custom
              </label>
            </div>
          </div>
        </div>

        {/* Right: logo */}
        <div className="flex flex-col items-start">
          <p className="text-sm font-medium text-ink mb-2">Clinic logo</p>
          <div
            className="rounded-xl border border-dashed border-border bg-paper flex items-center justify-center overflow-hidden"
            style={{ width: 120, height: 120 }}
          >
            {logoPreview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logoPreview}
                alt="Clinic logo preview"
                className="h-full w-full object-contain p-2"
              />
            ) : (
              <span className="text-xs text-ink-muted text-center px-2">No logo</span>
            )}
          </div>
          <div className="mt-3 flex gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="rounded-xl border border-border px-3 text-sm text-ink-muted hover:text-ink hover:bg-paper-elevated transition min-h-11 flex items-center"
            >
              {logoPreview ? "Change" : "Upload logo"}
            </button>
            {(logoPreview ?? logoUrl) && (
              <button
                type="button"
                onClick={onLogoRemove}
                className="rounded-xl border border-border px-3 text-sm text-ink-muted hover:text-ink hover:bg-paper-elevated transition min-h-11 flex items-center"
              >
                Remove
              </button>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            aria-label="Upload clinic logo"
            onChange={handleFileChange}
          />
          <p className="mt-2 text-xs text-ink-muted">Appears in PDF headers.</p>
        </div>
      </div>
    </SettingsCard>
  );
}
