"use client";

import type { SketchDetail, TextDetail } from "@/types/user";
import { SettingsCard } from "./SettingsCard";
import { SegmentedControl } from "./SegmentedControl";

type Props = {
  sketchDetail: SketchDetail;
  textDetail: TextDetail;
  conservativeMode: boolean;
  onSketchDetail: (v: SketchDetail) => void;
  onTextDetail: (v: TextDetail) => void;
  onConservativeMode: (v: boolean) => void;
};

const SKETCH_OPTIONS: { value: SketchDetail; label: string; description: string }[] = [
  {
    value: "simple",
    label: "Simple",
    description: "One stick figure only — best for holds, stretches, and static poses.",
  },
  {
    value: "standard",
    label: "Standard",
    description: "One or two figures (start/finish) depending on the exercise; instructions stay in text.",
  },
  {
    value: "detailed",
    label: "Detailed",
    description: "Three-panel movement sequence (start, mid, end) for complex exercises.",
  },
];

const TEXT_OPTIONS: { value: TextDetail; label: string; description: string }[] = [
  { value: "brief", label: "Brief", description: "Short patient-friendly instructions." },
  { value: "standard", label: "Standard", description: "Instructions plus key points." },
  { value: "detailed", label: "Detailed", description: "Instructions, cues, progressions, and review notes." },
];

export function AiSettingsCard({
  sketchDetail,
  textDetail,
  conservativeMode,
  onSketchDetail,
  onTextDetail,
  onConservativeMode,
}: Props) {
  const conservativeLabelId = "conservative-mode-label";
  const conservativeDescId = "conservative-mode-desc";

  return (
    <SettingsCard
      title="AI settings"
      subtitle="Control how detailed generated sketches and text should be."
      footer={
        <p className="text-xs text-ink-muted">
          AI output is a draft and must be reviewed before use.
        </p>
      }
    >
      <div className="space-y-6">
        <SegmentedControl
          id="sketch-detail"
          label="Sketch detail"
          options={SKETCH_OPTIONS}
          value={sketchDetail}
          onChange={onSketchDetail}
        />

        <SegmentedControl
          id="text-detail"
          label="Text detail"
          options={TEXT_OPTIONS}
          value={textDetail}
          onChange={onTextDetail}
        />

        <div>
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              <p id={conservativeLabelId} className="text-sm font-medium text-ink">
                Conservative clinical mode
              </p>
              <p id={conservativeDescId} className="mt-0.5 text-xs text-ink-muted">
                Prioritises safer, simpler instructions and avoids aggressive progressions or dosage
                suggestions.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={conservativeMode}
              aria-labelledby={conservativeLabelId}
              aria-describedby={conservativeDescId}
              onClick={() => onConservativeMode(!conservativeMode)}
              className={`relative shrink-0 inline-flex h-6 w-10 items-center rounded-full border-2 transition-colors focus:outline-none focus:ring-2 focus:ring-accent/40 ${
                conservativeMode
                  ? "bg-accent border-accent"
                  : "bg-paper-elevated border-border"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                  conservativeMode ? "translate-x-4" : "translate-x-0"
                }`}
              />
            </button>
          </div>
        </div>
      </div>
    </SettingsCard>
  );
}
