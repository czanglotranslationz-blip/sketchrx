const CHECKS = [
  "Exercise position is clear",
  "Equipment matches prescription",
  "Key points are clinically appropriate",
  "Image is safe for patient use",
];

export function ReviewChecklist() {
  return (
    <div className="rounded-xl border border-border bg-paper-elevated px-4 py-3">
      <p className="mb-2 text-[10px] font-medium uppercase tracking-wide text-ink-muted">
        Before saving, check
      </p>
      <ul className="space-y-1.5">
        {CHECKS.map((item) => (
          <li key={item} className="flex items-center gap-2 text-xs text-ink-muted">
            <span className="h-1 w-1 shrink-0 rounded-full bg-ink-muted/50" aria-hidden />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
