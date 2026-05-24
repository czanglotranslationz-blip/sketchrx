type Props = {
  onNew: () => void;
};

export function ProgramEmptyState({ onNew }: Props) {
  return (
    <div className="paper-stack rounded-2xl">
    <div className="flex flex-col items-center justify-center rounded-2xl overflow-hidden border border-border bg-[#fffdf7] py-16 px-8 text-center">
      <svg
        width="48"
        height="48"
        viewBox="0 0 48 48"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        className="text-ink-muted/25 mb-4"
        aria-hidden
      >
        <rect x="8" y="4" width="32" height="40" rx="3" />
        <path d="M16 14h16M16 20h16M16 26h10" />
        <circle cx="35" cy="35" r="8" fill="white" stroke="currentColor" />
        <path d="M35 31v8M31 35h8" />
      </svg>

      <h2 className="font-serif text-xl font-semibold text-ink mb-1.5">
        No programs yet
      </h2>
      <p className="text-sm text-ink-muted max-w-xs mb-6">
        Build a multi-exercise handout from your approved sketches and export it as a professional PDF.
      </p>

      <button
        type="button"
        onClick={onNew}
        className="rounded-md bg-accent px-5 py-2.5 text-sm font-medium text-white hover:bg-accent-hover transition min-h-11"
      >
        New Program
      </button>
    </div>
    </div>
  );
}
