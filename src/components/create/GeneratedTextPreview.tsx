import type { Exercise } from "@/types/exercise";

type Props = {
  exercise: Exercise;
};

function PillList({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div>
      <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-ink-muted">
        {title}
      </p>
      <ul className="flex flex-wrap gap-1.5">
        {items.map((item, i) => (
          <li
            key={i}
            className="rounded-full border border-border bg-white/70 px-2.5 py-1 text-[11px] text-ink"
          >
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Renders key points and progressions/regressions from AI generation.
 * Instructions and dosage are handled by ExerciseEditor and are intentionally omitted here.
 */
export function GeneratedTextPreview({ exercise }: Props) {
  const keyPoints = exercise.keyPoints ?? [];
  const progressions = exercise.progressions ?? [];
  const regressions = exercise.regressions ?? [];

  if (!keyPoints.length && !progressions.length && !regressions.length) {
    return null;
  }

  return (
    <div className="rounded-xl border border-border bg-paper-elevated px-5 py-4 space-y-4">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-muted">
        AI suggestions
      </p>

      {keyPoints.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-medium text-ink">Key points</p>
          <ul className="space-y-1">
            {keyPoints.map((point, i) => (
              <li key={i} className="flex gap-2 text-xs text-ink-muted">
                <span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent/60" aria-hidden />
                {point}
              </li>
            ))}
          </ul>
        </div>
      )}

      {(progressions.length > 0 || regressions.length > 0) && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-ink">Progressions</p>
          <PillList title="Harder" items={progressions} />
          <PillList title="Easier" items={regressions} />
        </div>
      )}

      <p className="text-[10px] italic text-ink-muted border-t border-border pt-2">
        AI suggestions are a draft only. Review before use.
      </p>
    </div>
  );
}
