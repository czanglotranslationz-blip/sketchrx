"use client";

type Option<T extends string> = {
  value: T;
  label: string;
  description?: string;
};

type Props<T extends string> = {
  id: string;
  label: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
};

export function SegmentedControl<T extends string>({
  id,
  label,
  options,
  value,
  onChange,
}: Props<T>) {
  return (
    <div>
      <p id={`${id}-label`} className="text-sm font-medium text-ink mb-2">
        {label}
      </p>
      <div
        role="radiogroup"
        aria-labelledby={`${id}-label`}
        className="flex rounded-xl border border-border bg-paper overflow-hidden w-fit"
      >
        {options.map((opt) => {
          const selected = opt.value === value;
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={opt.description ? `${opt.label}: ${opt.description}` : opt.label}
              onClick={() => onChange(opt.value)}
              className={`min-h-[38px] px-4 py-1.5 text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-accent/40 focus:ring-inset ${
                selected
                  ? "bg-ink text-white font-medium"
                  : "text-ink-muted hover:text-ink hover:bg-paper-elevated"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
      {options.find((o) => o.value === value)?.description && (
        <p className="mt-1.5 text-xs text-ink-muted">
          {options.find((o) => o.value === value)!.description}
        </p>
      )}
    </div>
  );
}
