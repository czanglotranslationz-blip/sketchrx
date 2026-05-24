"use client";

import type { Exercise } from "@/types/exercise";

type Props = {
  exercise: Exercise;
  onSave?: () => void | Promise<void>;
  onExportPdf?: () => void | Promise<void>;
  onGenerateAgain?: () => void;
  saving?: boolean;
  exporting?: boolean;
};

export function ExercisePreview({
  exercise,
  onSave,
  onExportPdf,
  onGenerateAgain,
  saving,
  exporting,
}: Props) {
  return (
    <div className="rounded-lg border border-border bg-paper-elevated shadow-sm overflow-hidden">
      {/* Image */}
      {exercise.imageUrl && (
        <div className="border-b border-border bg-white p-4 flex justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={exercise.imageUrl}
            alt={`Illustration of ${exercise.name}`}
            className="max-h-72 w-auto rounded object-contain"
          />
        </div>
      )}

      <div className="p-5 space-y-4">
        {/* Title + meta */}
        <div>
          <h2 className="font-serif text-xl font-semibold text-ink">{exercise.name}</h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            {exercise.bodyArea}
            {exercise.equipment !== "None" && ` · ${exercise.equipment}`}
            {" · "}
            {exercise.style}
          </p>
        </div>

        {/* Prescription */}
        {(exercise.sets || exercise.reps || exercise.frequency) && (
          <dl className="flex flex-wrap gap-4 text-sm">
            {exercise.sets && (
              <div>
                <dt className="font-medium text-ink">Sets</dt>
                <dd className="text-ink-muted">{exercise.sets}</dd>
              </div>
            )}
            {exercise.reps && (
              <div>
                <dt className="font-medium text-ink">Reps</dt>
                <dd className="text-ink-muted">{exercise.reps}</dd>
              </div>
            )}
            {exercise.frequency && (
              <div>
                <dt className="font-medium text-ink">Frequency</dt>
                <dd className="text-ink-muted">{exercise.frequency}</dd>
              </div>
            )}
          </dl>
        )}

        {/* Instructions */}
        {exercise.instructions.length > 0 && (
          <div>
            <p className="text-sm font-medium text-ink">Instructions</p>
            <ol className="mt-1.5 space-y-1 text-sm text-ink-muted list-decimal list-inside">
              {exercise.instructions.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </div>
        )}

        {/* Notes */}
        {exercise.notes && (
          <div>
            <p className="text-sm font-medium text-ink">Notes</p>
            <p className="mt-1 text-sm text-ink-muted">{exercise.notes}</p>
          </div>
        )}

        {/* Disclaimer */}
        <p className="text-xs italic text-ink-muted border-t border-border pt-3">
          Move Sketch is an exercise illustration and documentation aid. All exercises
          must be reviewed and approved by the qualified professional before being given to a client.
        </p>

        {/* Actions */}
        {(onSave || onExportPdf || onGenerateAgain) && (
          <div className="flex flex-wrap gap-2 pt-1">
            {onSave && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void onSave()}
                className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-50 transition"
              >
                {saving ? "Saving…" : "Save to Library"}
              </button>
            )}
            {onExportPdf && (
              <button
                type="button"
                disabled={exporting}
                onClick={() => void onExportPdf()}
                className="rounded-md border border-border bg-paper px-4 py-2 text-sm font-medium text-ink hover:bg-paper-elevated disabled:opacity-50 transition"
              >
                {exporting ? "Preparing PDF…" : "Export PDF"}
              </button>
            )}
            {onGenerateAgain && (
              <button
                type="button"
                onClick={onGenerateAgain}
                className="rounded-md border border-border px-4 py-2 text-sm text-ink-muted hover:text-ink hover:bg-paper-elevated transition"
              >
                Generate Again
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
