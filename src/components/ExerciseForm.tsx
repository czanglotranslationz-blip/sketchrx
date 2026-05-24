"use client";

import type { BodyArea, Equipment } from "@/types/exercise";
import { BODY_AREAS, EQUIPMENT_OPTIONS } from "@/types/exercise";

type FormValues = {
  name: string;
  bodyArea: BodyArea;
  equipment: Equipment;
  sets: string;
  reps: string;
  frequency: string;
  notes: string;
};

type Props = {
  values: FormValues;
  onChange: (values: FormValues) => void;
  onSubmit?: () => void;
  busy: boolean;
  /** When true the Generate Sketch submit button is hidden (used in Dev Mode) */
  hideSubmit?: boolean;
  /** Inline error shown under the exercise name field */
  nameError?: string;
  /** Rendered directly below the exercise name input (e.g. suggestion chips) */
  afterNameSlot?: React.ReactNode;
};

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[10px] font-semibold uppercase tracking-widest text-ink-muted mb-3">
      {children}
    </p>
  );
}

const inputClass =
  "w-full rounded-lg border border-border px-3 py-2 text-base sm:text-sm outline-none focus:border-accent focus:ring-2 focus:ring-ring bg-white min-h-11";
const selectClass = inputClass;

export function ExerciseForm({
  values,
  onChange,
  onSubmit,
  busy,
  hideSubmit = false,
  nameError,
  afterNameSlot,
}: Props) {
  function set<K extends keyof FormValues>(key: K, value: FormValues[K]) {
    onChange({ ...values, [key]: value });
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit?.();
      }}
      className="space-y-6"
    >
      {/* A. Movement */}
      <div>
        <SectionLabel>Movement</SectionLabel>
        <div>
          <label htmlFor="name" className="block text-sm font-medium text-ink mb-1.5">
            Exercise name
          </label>
          <input
            id="name"
            type="text"
            required
            value={values.name}
            onChange={(e) => set("name", e.target.value)}
            className={`${inputClass} ${nameError ? "border-red-300 focus:border-red-400 focus:ring-red-100" : ""}`}
            placeholder="e.g. Clam shell exercise"
            aria-describedby={nameError ? "name-error" : undefined}
          />
          {nameError && (
            <p id="name-error" className="mt-1 text-xs text-red-600" role="alert">
              {nameError}
            </p>
          )}
          {afterNameSlot}
        </div>
      </div>

      {/* B. Details */}
      <div>
        <SectionLabel>Details</SectionLabel>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="bodyArea" className="block text-sm font-medium text-ink mb-1.5">
              Body area
            </label>
            <select
              id="bodyArea"
              value={values.bodyArea}
              onChange={(e) => set("bodyArea", e.target.value as BodyArea)}
              className={selectClass}
            >
              {BODY_AREAS.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="equipment" className="block text-sm font-medium text-ink mb-1.5">
              Equipment
            </label>
            <select
              id="equipment"
              value={values.equipment}
              onChange={(e) => set("equipment", e.target.value as Equipment)}
              className={selectClass}
            >
              {EQUIPMENT_OPTIONS.map((eq) => (
                <option key={eq} value={eq}>{eq}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* C. Dosage */}
      <div>
        <SectionLabel>Dosage</SectionLabel>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="sets" className="block text-sm font-medium text-ink mb-1.5">
              Sets
            </label>
            <input
              id="sets"
              type="text"
              value={values.sets}
              onChange={(e) => set("sets", e.target.value)}
              className={inputClass}
              placeholder="e.g. 3"
            />
          </div>
          <div>
            <label htmlFor="reps" className="block text-sm font-medium text-ink mb-1.5">
              Reps
            </label>
            <input
              id="reps"
              type="text"
              value={values.reps}
              onChange={(e) => set("reps", e.target.value)}
              className={inputClass}
              placeholder="e.g. 10–15"
            />
          </div>
          <div>
            <label htmlFor="frequency" className="block text-sm font-medium text-ink mb-1.5">
              Frequency
            </label>
            <input
              id="frequency"
              type="text"
              value={values.frequency}
              onChange={(e) => set("frequency", e.target.value)}
              className={inputClass}
              placeholder="e.g. Daily"
            />
          </div>
        </div>
      </div>

      {/* D. Clinical notes */}
      <div>
        <SectionLabel>Clinical notes</SectionLabel>
        <label htmlFor="notes" className="block text-sm font-medium text-ink mb-1.5">
          Notes
        </label>
        <textarea
          id="notes"
          value={values.notes}
          onChange={(e) => set("notes", e.target.value)}
          rows={3}
          className={`${inputClass} resize-y`}
          placeholder="Pain-free range only, avoid shrugging…"
        />
      </div>

      {!hideSubmit && (
        <button
          type="submit"
          disabled={busy || !values.name.trim()}
          className="w-full rounded-xl bg-ink px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-ink/90 disabled:opacity-50 transition-colors"
        >
          {busy ? "Drawing…" : "Generate Sketch"}
        </button>
      )}
    </form>
  );
}
