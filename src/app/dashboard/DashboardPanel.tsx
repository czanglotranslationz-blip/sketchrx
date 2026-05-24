"use client";

import { motion } from "framer-motion";

type Props = {
  label?: string;
  title?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
};

export function DashboardPanel({ label, title, action, children, className = "" }: Props) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={`paper-card rounded-2xl overflow-hidden ${className}`}
    >
      {(label ?? title ?? action) ? (
        <div className="flex items-start justify-between px-5 pt-4 pb-3.5 border-b border-border/50">
          <div>
            {label && (
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted/70">
                {label}
              </p>
            )}
            {title && (
              <h2 className="mt-0.5 font-serif text-lg font-semibold text-ink leading-tight">
                {title}
              </h2>
            )}
          </div>
          {action && <div className="shrink-0 ml-4 mt-0.5">{action}</div>}
        </div>
      ) : null}
      <div className="p-5">{children}</div>
    </motion.div>
  );
}
