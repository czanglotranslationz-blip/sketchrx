"use client";

import { motion } from "framer-motion";

type Props = {
  value: number | string;
  label: string;
};

export function StatCard({ value, label }: Props) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="paper-card rounded-xl px-4 py-4"
    >
      <p className="font-serif text-2xl font-semibold text-ink leading-none">{value}</p>
      <p className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-ink-muted/70">
        {label}
      </p>
    </motion.div>
  );
}
