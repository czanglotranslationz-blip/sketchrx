"use client";

import type { AiGenerationOptions } from "@/types/exercise";

type OptionConfig = {
  key: keyof AiGenerationOptions;
  label: string;
  description: string;
};

const OPTIONS: OptionConfig[] = [
  {
    key: "instructions",
    label: "Add exercise instructions",
    description: "Creates simple patient-friendly steps.",
  },
  {
    key: "keyPoints",
    label: "Add key points",
    description: "Adds technique cues and safety reminders.",
  },
  {
    key: "progressions",
    label: "Add progression options",
    description: "Suggests easier and harder variations.",
  },
  {
    key: "dosage",
    label: "Add dosage suggestions",
    description: "Suggests default sets, reps, and frequency for review.",
  },
];

type Props = {
  value: AiGenerationOptions;
  onChange: (value: AiGenerationOptions) => void;
};

export function AIOptionsPanel({ value, onChange }: Props) {
  function toggle(key: keyof AiGenerationOptions) {
    onChange({ ...value, [key]: !value[key] });
  }

  return (
    <div className="paper-card rounded-2xl p-5 space-y-4">
      <div>
        <h2 className="font-serif text-lg font-semibold text-ink">AI exercise content</h2>
        <p className="mt-0.5 text-xs text-ink-muted">
          Choose what the AI generates alongside your sketch.
        </p>
      </div>

      <div className="space-y-3">
        {OPTIONS.map(({ key, label, description }) => (
          <label
            key={key}
            className="flex cursor-pointer items-start gap-3 rounded-lg px-2.5 py-3 hover:bg-paper transition-colors min-h-[44px]"
          >
            <input
              type="checkbox"
              checked={value[key]}
              onChange={() => toggle(key)}
              className="mt-0.5 h-5 w-5 shrink-0 rounded border-border text-accent accent-current"
            />
            <div>
              <p className="text-sm font-medium text-ink">{label}</p>
              <p className="text-xs text-ink-muted">{description}</p>
            </div>
          </label>
        ))}
      </div>

      <p className="text-[11px] italic text-ink-muted border-t border-border pt-3">
        AI text is a draft only and should be reviewed before use.
      </p>
    </div>
  );
}
