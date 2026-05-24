type Props = {
  message: string;
  sub?: string;
};

export function DashboardEmptyState({ message, sub }: Props) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-6 text-center">
      {/* Minimal stick figure */}
      <svg
        width="40"
        height="52"
        viewBox="0 0 40 52"
        fill="none"
        aria-hidden
        className="text-ink-muted opacity-30"
      >
        <circle cx="20" cy="6" r="5" stroke="currentColor" strokeWidth="1.5" />
        <line x1="20" y1="11" x2="20" y2="30" stroke="currentColor" strokeWidth="1.5" />
        <line x1="20" y1="18" x2="9" y2="27" stroke="currentColor" strokeWidth="1.5" />
        <line x1="20" y1="18" x2="31" y2="27" stroke="currentColor" strokeWidth="1.5" />
        <line x1="20" y1="30" x2="13" y2="47" stroke="currentColor" strokeWidth="1.5" />
        <line x1="20" y1="30" x2="27" y2="47" stroke="currentColor" strokeWidth="1.5" />
      </svg>
      <p className="text-sm text-ink-muted">{message}</p>
      {sub && <p className="text-xs text-ink-muted/60">{sub}</p>}
    </div>
  );
}
