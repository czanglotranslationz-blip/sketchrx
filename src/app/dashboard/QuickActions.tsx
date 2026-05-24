"use client";

import { motion } from "framer-motion";
import Link from "next/link";

export function QuickActions() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="flex flex-wrap gap-3"
    >
      <Link
        href="/create"
        className="hover-lift inline-flex min-h-11 items-center gap-2 rounded-xl bg-ink px-6 text-sm font-medium text-white shadow-sm transition hover:bg-ink/90 active:scale-[0.98]"
      >
        <span aria-hidden>+</span> Create Exercise
      </Link>

      <Link
        href="/library"
        className="hover-lift inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-paper-elevated px-6 text-sm font-medium text-ink shadow-sm transition hover:border-accent/40 active:scale-[0.98]"
      >
        View Library
      </Link>

      <Link
        href="/programs"
        className="hover-lift inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-paper-elevated px-6 text-sm font-medium text-ink shadow-sm transition hover:border-accent/40 active:scale-[0.98]"
      >
        Programs
      </Link>
    </motion.div>
  );
}
