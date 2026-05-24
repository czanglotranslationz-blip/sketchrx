import type { ReactNode } from "react";

type Props = {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
};

export function SettingsCard({ title, subtitle, children, footer }: Props) {
  return (
    <div className="paper-card rounded-2xl overflow-hidden">
      <div className="px-5 pt-5 sm:px-6 sm:pt-6 pb-1">
        <h2 className="font-serif text-lg font-semibold text-ink">{title}</h2>
        {subtitle && (
          <p className="mt-0.5 text-sm text-ink-muted">{subtitle}</p>
        )}
      </div>
      <div className="px-5 sm:px-6 py-5">{children}</div>
      {footer && (
        <div className="border-t border-border bg-paper px-5 sm:px-6 py-3">
          {footer}
        </div>
      )}
    </div>
  );
}
