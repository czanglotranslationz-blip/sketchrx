"use client";

import Link from "next/link";
import type { ExerciseProgram } from "@/types/program";
import type { Exercise } from "@/types/exercise";
import { formatRelativeTime } from "@/lib/formatRelativeTime";

type ResumeTarget =
  | { type: "program"; program: ExerciseProgram }
  | { type: "exercise"; exercise: Exercise };

type Props = {
  target: ResumeTarget | null;
  onOpenExercise?: (exercise: Exercise) => void;
};

export function ContinueEditingCard({ target, onOpenExercise }: Props) {
  if (!target) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-sm text-ink-muted">Nothing in progress yet.</p>
        <div className="flex gap-2 flex-wrap">
          <Link
            href="/create"
            className="rounded-lg border border-border bg-paper-elevated px-4 py-2 text-sm font-medium text-ink shadow-sm transition hover:border-accent/40 hover:shadow-md"
          >
            Start an exercise
          </Link>
          <Link
            href="/programs"
            className="rounded-lg border border-border bg-paper-elevated px-4 py-2 text-sm font-medium text-ink shadow-sm transition hover:border-accent/40 hover:shadow-md"
          >
            Open a program
          </Link>
        </div>
      </div>
    );
  }

  if (target.type === "program") {
    const { program } = target;
    return (
      <div>
        <p className="font-serif text-base font-semibold text-ink leading-snug">
          {program.title}
        </p>
        <p className="mt-0.5 text-xs text-ink-muted font-mono">
          {program.items.length} exercise{program.items.length !== 1 ? "s" : ""}
          {" · "}
          Updated {formatRelativeTime(program.updatedAt)}
        </p>
        <Link
          href={`/programs/${program.id}`}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-ink px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-ink/90 hover:shadow-md"
        >
          Resume editing
        </Link>
      </div>
    );
  }

  const { exercise } = target;
  return (
    <div>
      <p className="font-serif text-base font-semibold text-ink leading-snug">
        {exercise.name}
      </p>
      <p className="mt-0.5 text-xs text-ink-muted font-mono">
        {exercise.bodyArea}
        {exercise.equipment !== "None" ? ` · ${exercise.equipment}` : ""}
        {" · "}
        Updated {formatRelativeTime(exercise.updatedAt)}
      </p>
      <button
        type="button"
        onClick={() => onOpenExercise?.(exercise)}
        className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-ink px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-ink/90 hover:shadow-md"
      >
        Open in editor
      </button>
    </div>
  );
}
