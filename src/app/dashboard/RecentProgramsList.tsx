"use client";

import Link from "next/link";
import type { ExerciseProgram, ProgramStatus } from "@/types/program";
import { formatRelativeTime } from "@/lib/formatRelativeTime";

const STATUS_STYLES: Record<ProgramStatus, string> = {
  draft: "border-amber-200 text-amber-700",
  approved: "border-green-200 text-green-700",
  shared: "border-blue-200 text-blue-700",
  archived: "border-border text-ink-muted",
};

const STATUS_LABELS: Record<ProgramStatus, string> = {
  draft: "Draft",
  approved: "Approved",
  shared: "Shared",
  archived: "Archived",
};

type Props = {
  programs: ExerciseProgram[];
};

function ThumbnailStack({ items }: { items: ExerciseProgram["items"] }) {
  const previews = items.slice(0, 3).filter((i) => i.imageUrl);
  if (previews.length === 0) return null;
  return (
    <div className="flex items-center -space-x-2 shrink-0">
      {previews.map((item, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={item.id}
          src={item.imageUrl}
          alt=""
          style={{ zIndex: previews.length - i }}
          className="h-7 w-7 rounded-full border border-border bg-white object-contain p-0.5 relative"
        />
      ))}
    </div>
  );
}

export function RecentProgramsList({ programs }: Props) {
  const visible = programs.filter((p) => p.status !== "archived").slice(0, 5);

  if (visible.length === 0) {
    return (
      <p className="text-sm text-ink-muted">No programs yet.</p>
    );
  }

  return (
    <ul className="space-y-2">
      {visible.map((program) => (
        <li key={program.id}>
          <Link
            href={`/programs/${program.id}`}
            className="group flex items-center gap-3 rounded-lg border border-border/60 bg-paper px-3.5 py-2.5 transition hover:border-accent/30 hover:bg-paper-elevated hover:shadow-sm"
          >
            <ThumbnailStack items={program.items} />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-ink truncate group-hover:text-accent transition-colors">
                {program.title}
              </p>
              <p className="text-[11px] text-ink-muted/70 font-mono mt-0.5">
                {program.items.length} exercise{program.items.length !== 1 ? "s" : ""}
                {" · "}
                {formatRelativeTime(program.updatedAt)}
              </p>
            </div>
            <span
              className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium ${STATUS_STYLES[program.status]}`}
            >
              {STATUS_LABELS[program.status]}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
