"use client";

import { motion, useReducedMotion } from "framer-motion";

type Props = {
  label?: string;
};

export function SketchLoadingState({ label = "Drawing your exercise…" }: Props) {
  const reduceMotion = useReducedMotion();

  return (
    <div
      className="flex flex-col items-center justify-center gap-6 py-16"
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      <div className="w-64 text-ink-muted">
        {reduceMotion ? (
          <svg viewBox="0 0 300 80" aria-hidden className="w-full opacity-30">
            <path
              d="M20 45 C80 20, 140 70, 220 40 S280 45, 290 35"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        ) : (
          <svg viewBox="0 0 300 80" aria-hidden className="w-full">
            <motion.path
              d="M20 45 C80 20, 140 70, 220 40 S280 45, 290 35"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0.2 }}
              animate={{ pathLength: 1, opacity: 0.5 }}
              transition={{
                duration: 1.6,
                repeat: Infinity,
                repeatType: "loop",
                ease: "easeInOut",
              }}
            />
          </svg>
        )}
      </div>

      <div className="text-center space-y-1">
        <p className="text-sm font-medium text-ink">{label}</p>
        <p className="text-xs text-ink-muted">Creating a clean, patient-friendly sketch</p>
      </div>
    </div>
  );
}
