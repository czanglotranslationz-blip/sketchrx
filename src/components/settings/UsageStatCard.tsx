type Props = {
  label: string;
  value: string | number | null;
  sub?: string;
  progress?: { used: number; limit: number };
};

export function UsageStatCard({ label, value, sub, progress }: Props) {
  const pct =
    progress && progress.limit > 0
      ? Math.min((progress.used / progress.limit) * 100, 100)
      : null;

  return (
    <div className="rounded-xl border border-border bg-paper-elevated shadow-sm px-4 py-4">
      <p className="text-xs uppercase tracking-[0.15em] text-ink-muted mb-1">{label}</p>
      <p className="text-2xl font-semibold text-ink tabular-nums">
        {value ?? <span className="text-ink-muted text-base font-normal">—</span>}
      </p>
      {sub && <p className="mt-0.5 text-xs text-ink-muted">{sub}</p>}
      {pct !== null && (
        <div className="mt-2 h-1 rounded-full bg-border overflow-hidden">
          <div
            className="h-full rounded-full bg-accent/60 transition-all"
            style={{ width: `${pct}%` }}
            aria-hidden="true"
          />
        </div>
      )}
    </div>
  );
}
