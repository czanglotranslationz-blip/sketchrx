import type { ProgramExerciseItem } from "@/types/program";

type Props = {
  items: ProgramExerciseItem[];
};

function PlaceholderSlot() {
  return (
    <div className="h-16 w-16 flex-shrink-0 rounded-lg border border-dashed border-border bg-paper flex items-center justify-center">
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        className="text-ink-muted/30"
        aria-hidden
      >
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <path d="M3 9h18M9 21V9" />
      </svg>
    </div>
  );
}

export function ProgramCoverPreview({ items }: Props) {
  const previews = items.slice(0, 3);
  const slots = [...previews, ...Array(Math.max(0, 3 - previews.length)).fill(null)];

  if (items.length === 0) {
    return (
      <div className="flex h-16 items-center justify-center gap-1.5 rounded-lg border border-dashed border-border bg-paper px-3">
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          className="text-ink-muted/30 shrink-0"
          aria-hidden
        >
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
        </svg>
        <span className="text-[11px] text-ink-muted/50 font-mono">No exercises yet</span>
      </div>
    );
  }

  return (
    <div className="flex gap-2">
      {slots.map((item: ProgramExerciseItem | null, i) =>
        item?.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={item.id}
            src={item.imageUrl}
            alt=""
            className="h-16 w-16 flex-shrink-0 rounded-lg border border-border bg-white object-contain p-1 shadow-sm"
          />
        ) : (
          <PlaceholderSlot key={`placeholder-${i}`} />
        ),
      )}
    </div>
  );
}
