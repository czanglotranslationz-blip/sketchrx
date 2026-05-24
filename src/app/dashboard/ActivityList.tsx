"use client";

import type { DashboardActivity, DashboardActivityKind } from "@/lib/firestore";
import { formatRelativeTime } from "@/lib/formatRelativeTime";

const KIND_PREFIX: Record<DashboardActivityKind, string> = {
  exercise_exported: "Exported",
  program_exported: "Exported",
  program_shared: "Shared",
  exercise_generated: "Generated",
};

type Props = {
  items: DashboardActivity[];
};

export function ActivityList({ items }: Props) {
  if (items.length === 0) {
    return (
      <p className="text-xs text-ink-muted/70 font-mono">No recent activity.</p>
    );
  }

  return (
    <ul className="space-y-2.5">
      {items.map((item) => (
        <li key={item.id} className="flex items-start justify-between gap-3">
          <p className="text-sm text-ink-muted leading-snug">
            <span className="text-ink-muted/60 font-mono text-[11px] uppercase tracking-wide mr-1.5">
              {KIND_PREFIX[item.kind]}
            </span>
            {item.label}
          </p>
          <span className="shrink-0 text-[10px] text-ink-muted/50 font-mono whitespace-nowrap mt-0.5">
            {formatRelativeTime(item.createdAt)}
          </span>
        </li>
      ))}
    </ul>
  );
}
