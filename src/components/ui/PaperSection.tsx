import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { ui } from "@/lib/ui";

type Props = {
  children: ReactNode;
  className?: string;
};

/**
 * Section container — groups related controls on a page with a faint panel
 * background, adding visual hierarchy without heavy borders or shadows.
 */
export function PaperSection({ children, className = "" }: Props) {
  return (
    <section className={cn(ui.section, className)}>
      {children}
    </section>
  );
}
