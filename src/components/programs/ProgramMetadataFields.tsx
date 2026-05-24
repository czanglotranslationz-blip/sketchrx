import type { ProgramMetadata } from "@/types/program";

type Props = {
  value: ProgramMetadata;
  onChange: (value: ProgramMetadata) => void;
  disabled?: boolean;
};

export function ProgramMetadataFields({ value, onChange, disabled }: Props) {
  function set<K extends keyof ProgramMetadata>(key: K, val: string) {
    onChange({ ...value, [key]: val || undefined });
  }

  return (
    <div className="space-y-3">
      <p className="text-[11px] text-ink-muted font-mono uppercase tracking-wider">
        Program context{" "}
        <span className="normal-case font-normal text-ink-muted/70">— optional</span>
      </p>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-medium text-ink mb-1">
            Focus / condition
          </label>
          <input
            type="text"
            value={value.focus ?? ""}
            onChange={(e) => set("focus", e.target.value)}
            placeholder="e.g. Shoulder rehab"
            disabled={disabled}
            className="w-full rounded border border-border bg-white px-2.5 py-1.5 text-sm outline-none focus:border-accent focus:ring-1 focus:ring-accent disabled:opacity-50"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-ink mb-1">
            Phase / week
          </label>
          <input
            type="text"
            value={value.phase ?? ""}
            onChange={(e) => set("phase", e.target.value)}
            placeholder="e.g. Week 2"
            disabled={disabled}
            className="w-full rounded border border-border bg-white px-2.5 py-1.5 text-sm outline-none focus:border-accent focus:ring-1 focus:ring-accent disabled:opacity-50"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-ink mb-1">
          Clinician notes{" "}
          <span className="text-ink-muted font-normal">(not shown to client)</span>
        </label>
        <textarea
          value={value.notes ?? ""}
          onChange={(e) => set("notes", e.target.value)}
          placeholder="Internal notes…"
          disabled={disabled}
          rows={2}
          className="w-full rounded border border-border bg-white px-2.5 py-1.5 text-sm outline-none focus:border-accent focus:ring-1 focus:ring-accent resize-y disabled:opacity-50"
        />
      </div>
    </div>
  );
}
