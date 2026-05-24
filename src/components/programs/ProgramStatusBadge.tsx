import type { ExerciseProgram } from "@/types/program";
import {
  getProgramDisplayStatus,
  getDisplayStatusLabel,
  getDisplayStatusBadgeClass,
} from "@/lib/program-status";

type Props = {
  program: Pick<ExerciseProgram, "status" | "shareEnabled" | "exportedAt">;
  className?: string;
};

export function ProgramStatusBadge({ program, className = "" }: Props) {
  const status = getProgramDisplayStatus(program);
  const label = getDisplayStatusLabel(status);
  const badgeClass = getDisplayStatusBadgeClass(status);

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium leading-none ${badgeClass} ${className}`}
    >
      {label}
    </span>
  );
}
