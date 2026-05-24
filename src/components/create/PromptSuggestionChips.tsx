"use client";

import type { BodyArea, Equipment } from "@/types/exercise";

type Suggestion = {
  name: string;
  bodyArea?: BodyArea;
  equipment?: Equipment;
};

const SUGGESTIONS: Suggestion[] = [
  { name: "Clam shell exercise", bodyArea: "Hip" },
  { name: "Glute bridge", bodyArea: "Hip" },
  { name: "Standing calf raise", bodyArea: "Ankle/Foot" },
  { name: "Single leg heel raise", bodyArea: "Ankle/Foot" },
  { name: "Wall sit", bodyArea: "Knee", equipment: "Wall" },
  { name: "Sit to stand", bodyArea: "Knee" },
  { name: "Single leg balance", bodyArea: "Ankle/Foot" },
  { name: "Pallof press", bodyArea: "Spine", equipment: "Resistance band" },
  { name: "Banded shoulder external rotation", bodyArea: "Shoulder", equipment: "Resistance band" },
  { name: "Seated dumbbell press", bodyArea: "Shoulder", equipment: "Dumbbell" },
  { name: "Dead bug", bodyArea: "Spine" },
  { name: "Bird dog", bodyArea: "Spine" },
  { name: "Side-lying hip abduction", bodyArea: "Hip" },
  { name: "Prone hip extension", bodyArea: "Hip" },
  { name: "Terminal knee extension", bodyArea: "Knee", equipment: "Resistance band" },
  { name: "Shoulder pendulum", bodyArea: "Shoulder" },
  { name: "Cat cow stretch", bodyArea: "Spine" },
  { name: "Wrist flexion stretch", bodyArea: "Wrist/Hand" },
];

type Props = {
  bodyArea: BodyArea;
  currentName: string;
  onSelect: (name: string, suggestion: Suggestion) => void;
};

export function PromptSuggestionChips({ bodyArea, currentName, onSelect }: Props) {
  const lower = currentName.toLowerCase();

  const ranked = SUGGESTIONS.filter((s) => {
    if (lower.length > 2 && !s.name.toLowerCase().includes(lower)) return false;
    return true;
  }).sort((a, b) => {
    const aMatch = a.bodyArea === bodyArea ? -1 : 0;
    const bMatch = b.bodyArea === bodyArea ? -1 : 0;
    return aMatch - bMatch;
  }).slice(0, 6);

  if (ranked.length === 0) return null;

  return (
    <div className="mt-2">
      <p className="mb-1.5 text-[10px] font-medium uppercase tracking-wide text-ink-muted">
        Suggestions
      </p>
      <div className="flex flex-wrap gap-1.5">
        {ranked.map((s) => (
          <button
            key={s.name}
            type="button"
            onClick={() => onSelect(s.name, s)}
            className="rounded-full border border-border bg-white/70 px-3 py-2 text-xs text-ink hover:bg-paper-elevated active:scale-[0.98] transition-colors min-h-9"
          >
            {s.name}
          </button>
        ))}
      </div>
    </div>
  );
}
