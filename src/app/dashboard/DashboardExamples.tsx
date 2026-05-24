"use client";

import { useRouter } from "next/navigation";

const EXAMPLES = [
  "Clam shell exercise",
  "Banded shoulder external rotation",
  "Glute bridge",
  "Wall sit",
  "Heel raises",
];

export function DashboardExamples() {
  const router = useRouter();

  return (
    <div className="mt-4 flex flex-wrap gap-2">
      {EXAMPLES.map((name) => (
        <button
          key={name}
          type="button"
          onClick={() =>
            router.push(`/create?name=${encodeURIComponent(name)}`)
          }
          className="rounded-full border border-border bg-paper-elevated px-3.5 py-1.5 text-sm text-ink shadow-sm transition hover:border-accent/40 hover:shadow"
        >
          {name}
        </button>
      ))}
    </div>
  );
}
