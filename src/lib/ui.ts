/**
 * Shared visual-depth token strings.
 * These mirror the CSS utility classes defined in globals.css so components
 * can compose them via className without importing a separate CSS file.
 */
export const ui = {
  /** Elevated card surface — replaces ad-hoc `rounded-2xl border … shadow-sm` recipes */
  paperCard: "paper-card rounded-2xl",

  /** Section container — groups related controls on a page */
  paperPanel: "paper-panel rounded-3xl",

  /** Document/preview surface — A4 panels, sketch result cards */
  paperSheet: "paper-sheet rounded-xl",

  /** Stacked-paper effect — program/PDF/preview document cards (use sparingly) */
  paperStack: "paper-stack",

  /** Exercise image frame */
  sketchFrame: "sketch-frame rounded-xl",

  /** Hover-lift for interactive cards and primary buttons */
  hoverLift: "hover-lift",

  /** Minimum 44 px touch target with comfortable horizontal padding */
  touchTarget: "min-h-11 px-4",

  /** Full-width touch target (forms, mobile CTAs) */
  touchTargetFull: "min-h-11 w-full px-4",

  /** Section container for page groups — panel + responsive padding */
  section: "paper-panel rounded-3xl p-4 sm:p-6",
} as const;

export type UiKey = keyof typeof ui;
