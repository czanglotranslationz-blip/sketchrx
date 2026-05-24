"use client";

import { useState } from "react";
import { validateHandoutLabel, HANDOUT_LABEL_MAX_LENGTH } from "@/lib/handout-label";

type Props = {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
};

export function HandoutLabelField({ value, onChange, disabled }: Props) {
  const [confirmWarning, setConfirmWarning] = useState(false);
  const validation = validateHandoutLabel(value);

  function handleChange(next: string) {
    setConfirmWarning(false);
    onChange(next);
  }

  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-medium text-ink">
        Handout label <span className="font-normal text-ink-muted">(optional)</span>
      </label>
      <p className="text-[11px] text-ink-muted leading-relaxed">
        Initials or short label only (e.g. J.S.). Do not enter full name or date of birth.
      </p>
      <input
        type="text"
        value={value}
        onChange={(e) => handleChange(e.target.value)}
        maxLength={HANDOUT_LABEL_MAX_LENGTH + 4}
        placeholder="e.g. J.S."
        disabled={disabled}
        className="w-full max-w-xs rounded border border-border bg-white px-2.5 py-1.5 text-sm outline-none focus:border-accent focus:ring-1 focus:ring-accent disabled:opacity-50"
      />
      {validation.error && (
        <p className="text-xs text-red-600 font-medium">{validation.error}</p>
      )}
      {validation.warning && !validation.error && (
        <div className="rounded border border-amber-200 bg-amber-50 px-2.5 py-2 text-xs text-amber-900">
          <p>{validation.warning}</p>
          {!confirmWarning ? (
            <button
              type="button"
              className="mt-1.5 underline font-medium"
              onClick={() => setConfirmWarning(true)}
            >
              Use anyway
            </button>
          ) : (
            <p className="mt-1 text-amber-700">You chose to use this label.</p>
          )}
        </div>
      )}
    </div>
  );
}

/** Whether the current value can be saved (valid or empty, warnings allowed after confirm). */
export function canSaveHandoutLabel(value: string, confirmWarning: boolean): boolean {
  const v = validateHandoutLabel(value);
  if (!v.ok) return false;
  if (!v.normalized) return true;
  if (v.warning && !confirmWarning) return false;
  return true;
}
