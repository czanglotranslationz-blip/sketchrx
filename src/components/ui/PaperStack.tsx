import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { ui } from "@/lib/ui";

type Props = {
  children: ReactNode;
  className?: string;
};

/**
 * Stacked-paper effect — use sparingly on major document/preview surfaces
 * (program cards, PDF previews, empty states). Creates the illusion of
 * layered paper sheets via CSS pseudo-elements.
 *
 * The parent must NOT have `overflow-hidden` as that clips the pseudo layers.
 * This component applies `isolate` automatically.
 */
export function PaperStack({ children, className = "" }: Props) {
  return (
    <div className={cn(ui.paperStack, ui.paperSheet, className)}>
      {children}
    </div>
  );
}
