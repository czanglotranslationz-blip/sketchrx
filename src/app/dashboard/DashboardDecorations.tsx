/** Barely-visible corner stick-figure decorations. opacity-[0.04] by design. */
export function DashboardDecorations() {
  return (
    <>
      {/* Bottom-right: calf raise figure */}
      <svg
        width="100"
        height="120"
        viewBox="0 0 100 120"
        fill="none"
        aria-hidden
        className="pointer-events-none select-none absolute bottom-4 right-6 opacity-[0.055] text-ink"
      >
        {/* Head */}
        <circle cx="50" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
        {/* Body (leaning slightly, raised heels) */}
        <line x1="50" y1="21" x2="50" y2="62" stroke="currentColor" strokeWidth="2" />
        {/* Arms out */}
        <line x1="50" y1="36" x2="28" y2="50" stroke="currentColor" strokeWidth="2" />
        <line x1="50" y1="36" x2="72" y2="50" stroke="currentColor" strokeWidth="2" />
        {/* Legs */}
        <line x1="50" y1="62" x2="38" y2="85" stroke="currentColor" strokeWidth="2" />
        <line x1="50" y1="62" x2="62" y2="85" stroke="currentColor" strokeWidth="2" />
        {/* Feet on tiptoe (raised heel lines) */}
        <line x1="38" y1="85" x2="34" y2="83" stroke="currentColor" strokeWidth="1.5" />
        <line x1="62" y1="85" x2="66" y2="83" stroke="currentColor" strokeWidth="1.5" />
        {/* Ground line */}
        <line x1="20" y1="90" x2="80" y2="90" stroke="currentColor" strokeWidth="1" strokeDasharray="4 3" />
      </svg>

      {/* Bottom-left: bridge / hip lift figure */}
      <svg
        width="78"
        height="54"
        viewBox="0 0 130 90"
        fill="none"
        aria-hidden
        className="pointer-events-none select-none absolute bottom-4 left-6 opacity-[0.055] text-ink"
      >
        {/* Head (lying) */}
        <circle cx="15" cy="42" r="9" stroke="currentColor" strokeWidth="2" />
        {/* Torso arched up */}
        <path d="M 24 42 Q 55 12 90 38" stroke="currentColor" strokeWidth="2" fill="none" />
        {/* Upper arm down */}
        <line x1="30" y1="42" x2="32" y2="58" stroke="currentColor" strokeWidth="2" />
        <line x1="40" y1="40" x2="42" y2="56" stroke="currentColor" strokeWidth="2" />
        {/* Thighs */}
        <line x1="90" y1="38" x2="92" y2="58" stroke="currentColor" strokeWidth="2" />
        {/* Lower legs */}
        <line x1="92" y1="58" x2="95" y2="75" stroke="currentColor" strokeWidth="2" />
        {/* Feet flat */}
        <line x1="88" y1="75" x2="102" y2="75" stroke="currentColor" strokeWidth="1.5" />
        {/* Ground line */}
        <line x1="5" y1="80" x2="115" y2="80" stroke="currentColor" strokeWidth="1" strokeDasharray="4 3" />
      </svg>
    </>
  );
}
