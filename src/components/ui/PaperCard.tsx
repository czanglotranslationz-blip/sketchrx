import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { ui } from "@/lib/ui";

type Props = {
  children: ReactNode;
  className?: string;
  /** Add hover-lift depth animation */
  interactive?: boolean;
  as?: "div" | "article" | "li";
};

/**
 * Elevated paper card surface. The canonical replacement for the ad-hoc
 * `rounded-2xl border border-border bg-paper-elevated shadow-sm` recipe.
 */
export function PaperCard({ children, className = "", interactive = false, as: Tag = "div" }: Props) {
  return (
    <Tag className={cn(ui.paperCard, interactive ? ui.hoverLift : undefined, className)}>
      {children}
    </Tag>
  );
}
