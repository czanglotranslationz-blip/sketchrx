"use client";

import type { ProgramTemplate } from "@/types/program-template";

type Props = {
  open: boolean;
  templates: ProgramTemplate[];
  loading: boolean;
  onSelect: (template: ProgramTemplate) => void;
  onClose: () => void;
};

export function TemplatePickerModal({
  open,
  templates,
  loading,
  onSelect,
  onClose,
}: Props) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
      <div
        className="w-full max-w-lg max-h-[80vh] flex flex-col rounded-xl border border-border bg-paper-elevated shadow-lg"
        role="dialog"
        aria-modal
        aria-label="Choose program template"
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4 shrink-0">
          <h2 className="font-serif text-lg font-semibold text-ink">New from template</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-sm text-ink-muted hover:text-ink"
          >
            Close
          </button>
        </div>
        <div className="overflow-y-auto p-4 space-y-2">
          {loading && (
            <p className="text-sm text-ink-muted py-8 text-center">Loading templates…</p>
          )}
          {!loading && templates.length === 0 && (
            <p className="text-sm text-ink-muted py-8 text-center">
              No templates yet. Save a program as a template from the program builder.
            </p>
          )}
          {templates.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onSelect(t)}
              className="w-full text-left rounded-lg border border-border bg-paper px-4 py-3 hover:border-accent/40 hover:bg-paper-elevated transition"
            >
              <p className="font-medium text-ink">{t.name}</p>
              <p className="text-xs text-ink-muted mt-0.5">
                {t.items.length} exercise{t.items.length !== 1 ? "s" : ""}
                {t.pdfStyle ? ` · ${t.pdfStyle.replace(/_/g, " ")}` : ""}
              </p>
              {t.description && (
                <p className="text-xs text-ink-muted mt-1 line-clamp-2">{t.description}</p>
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
