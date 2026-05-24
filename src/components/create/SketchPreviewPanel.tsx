"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { SketchLoadingState } from "./SketchLoadingState";
import type { Exercise } from "@/types/exercise";

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center gap-5 py-16">
      <div className="relative">
        <svg
          viewBox="0 0 120 120"
          className="h-28 w-28 opacity-[0.06]"
          aria-hidden
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {/* Faint stick figure */}
          <circle cx="60" cy="22" r="10" />
          <line x1="60" y1="32" x2="60" y2="75" />
          <line x1="60" y1="45" x2="40" y2="60" />
          <line x1="60" y1="45" x2="80" y2="60" />
          <line x1="60" y1="75" x2="45" y2="100" />
          <line x1="60" y1="75" x2="75" y2="100" />
        </svg>
        <svg
          viewBox="0 0 24 24"
          className="absolute -bottom-1 -right-1 h-8 w-8 text-ink-muted/30"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          aria-hidden
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L6.832 19.82a4.5 4.5 0 0 1-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 0 1 1.13-1.897L16.863 4.487Zm0 0L19.5 7.125"
          />
        </svg>
      </div>
      <div className="text-center space-y-1 px-6">
        <p className="text-sm font-medium text-ink">Your sketch will appear here.</p>
        <p className="text-xs text-ink-muted">
          Enter an exercise name and click Generate Sketch.
        </p>
      </div>
    </div>
  );
}

type ImageActionsProps = {
  imageUrl: string;
  exerciseName: string;
  onGenerateAgain?: () => void;
  onOpenFull: () => void;
};

function ImageActions({ imageUrl, exerciseName, onGenerateAgain, onOpenFull }: ImageActionsProps) {
  function handleDownload() {
    const a = document.createElement("a");
    a.href = imageUrl;
    a.download = `${exerciseName.replace(/\s+/g, "-").toLowerCase()}-sketch.png`;
    a.click();
  }

  return (
    <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-border">
      {onGenerateAgain && (
        <button
          type="button"
          onClick={onGenerateAgain}
          className="rounded-lg border border-border bg-paper px-3.5 py-2 text-sm font-medium text-ink hover:bg-paper-elevated transition-colors"
        >
          Regenerate
        </button>
      )}
      <button
        type="button"
        onClick={onOpenFull}
        aria-label="Open full size sketch"
        className="rounded-lg border border-border bg-paper px-3.5 py-2 text-sm font-medium text-ink hover:bg-paper-elevated transition-colors"
      >
        Open full size
      </button>
      <button
        type="button"
        onClick={handleDownload}
        aria-label="Download sketch as PNG"
        className="rounded-lg border border-border bg-paper px-3.5 py-2 text-sm text-ink-muted hover:text-ink hover:bg-paper-elevated transition-colors"
      >
        Download
      </button>
    </div>
  );
}

type LightboxProps = {
  imageUrl: string;
  exerciseName: string;
  onClose: () => void;
};

function Lightbox({ imageUrl, exerciseName, onClose }: LightboxProps) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal
      aria-label={`Full size sketch for ${exerciseName}`}
      onClick={onClose}
    >
      <div
        className="relative max-h-full max-w-4xl rounded-2xl bg-white p-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close full size view"
          autoFocus
          className="absolute right-3 top-3 z-10 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-border bg-paper text-ink-muted shadow-sm hover:bg-paper-elevated hover:text-ink transition-colors focus:outline-none focus:ring-2 focus:ring-accent/40"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
            <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round"/>
          </svg>
        </button>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl}
          alt={`Full size sketch for ${exerciseName}`}
          className="max-h-[80vh] w-auto rounded object-contain"
        />
      </div>
    </div>
  );
}

type Props = {
  isLoading: boolean;
  loadingLabel?: string | null;
  exercise?: Exercise;
  isReused?: boolean;
  onGenerateAgain?: () => void;
};

export function SketchPreviewPanel({
  isLoading,
  loadingLabel,
  exercise,
  isReused,
  onGenerateAgain,
}: Props) {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const reduceMotion = useReducedMotion();

  const hasImage = !!exercise?.imageUrl;

  return (
    <>
      {/* Outer wrapper provides the paper-stack shadow layers when showing a result */}
      <div className={hasImage ? "paper-stack rounded-2xl" : "paper-card rounded-2xl"}>
      <div className={`rounded-2xl overflow-hidden ${hasImage ? "border border-border bg-[#fffdf7]" : "bg-white/80"}`}>
        {/* Header */}
        <div className="px-6 pt-5 pb-4 border-b border-border">
          <h2 className="font-serif text-xl font-semibold text-ink">Live sketch preview</h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Review the illustration before saving it to your library.
          </p>
        </div>

        {/* Body */}
        <div className="px-6 py-5 min-h-[280px] sm:min-h-[360px] lg:min-h-[460px] flex flex-col">
          <AnimatePresence mode="wait">
            {isLoading ? (
              <motion.div
                key="loading"
                initial={reduceMotion ? {} : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={reduceMotion ? {} : { opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="flex-1 flex items-center justify-center"
              >
                <SketchLoadingState
                  label={loadingLabel ?? "Drawing your exercise…"}
                />
              </motion.div>
            ) : hasImage ? (
              <motion.div
                key="image"
                initial={reduceMotion ? {} : { opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={reduceMotion ? {} : { opacity: 0 }}
                transition={{ duration: 0.3, ease: "easeOut" }}
                className="flex-1 flex flex-col gap-4"
              >
                {isReused && (
                  <p className="rounded-lg border border-accent/20 bg-accent/5 px-3 py-2 text-xs text-ink-muted">
                    Matched an existing sketch from your library — no generation needed.
                  </p>
                )}
                <div className="sketch-frame rounded-xl flex justify-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={exercise!.imageUrl}
                    alt={`Generated sketch for ${exercise!.name}`}
                    className="max-h-[50vh] sm:max-h-[65vh] w-full object-contain rounded"
                  />
                </div>
                <ImageActions
                  imageUrl={exercise!.imageUrl}
                  exerciseName={exercise!.name}
                  onGenerateAgain={onGenerateAgain}
                  onOpenFull={() => setLightboxOpen(true)}
                />
              </motion.div>
            ) : (
              <motion.div
                key="empty"
                initial={reduceMotion ? {} : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={reduceMotion ? {} : { opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="flex-1 flex items-center justify-center"
              >
                <EmptyState />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
      </div>

      {lightboxOpen && exercise?.imageUrl && (
        <Lightbox
          imageUrl={exercise.imageUrl}
          exerciseName={exercise.name}
          onClose={() => setLightboxOpen(false)}
        />
      )}
    </>
  );
}
