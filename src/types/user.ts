import type { PdfStyle } from "@/types/program";

export type UserTier = "free" | "starter" | "pro" | "clinic";

export type TierLimits = {
  /** Max AI generations per calendar month. -1 = unlimited. */
  generationLimit: number;
  /** Max programs. -1 = unlimited. */
  programLimit: number;
  /** Whether share links (client-facing program URLs) are enabled. */
  shareLinksEnabled: boolean;
  /** Max exercises per program. -1 = unlimited. */
  maxExercisesPerProgram: number;
};

/** Per-user limit overrides set by admin support (server-written only). */
export type TierOverrides = Partial<TierLimits> & {
  expiresAt?: string;
  reason?: string;
  setBy?: string;
  setAt?: string;
};

export type BillingInfo = {
  provider: "stripe";
  customerId: string;
  subscriptionId?: string;
  priceId?: string;
  status: "active" | "past_due" | "canceled" | "trialing" | "incomplete";
  currentPeriodEnd?: string;
  adminOverride?: boolean;
};

export type MonthlyUsageFields = {
  generationBonus?: number;
  adjustmentNote?: string;
  adjustedBy?: string;
};

export type SketchDetail = "simple" | "standard" | "detailed";
export type TextDetail = "brief" | "standard" | "detailed";

export type ClinicSettings = {
  userId: string;
  clinicName: string;
  clinicianName: string;
  logoUrl?: string;
  defaultDisclaimer: string;
  tier: UserTier;

  // Branding
  brandColor?: string;
  pdfFooter?: string;

  // PDF defaults
  defaultSets?: string;
  defaultReps?: string;
  defaultFrequency?: string;
  defaultPdfStyle?: PdfStyle;

  // AI settings
  sketchDetail?: SketchDetail;
  textDetail?: TextDetail;
  conservativeMode?: boolean;

  /** Default share link lifetime in days; 0 = never expires. */
  defaultShareExpiryDays?: number;
  /** When true, handout label is omitted from public share pages. */
  omitHandoutLabelOnShare?: boolean;

  tierOverrides?: TierOverrides;
  billing?: BillingInfo;
};

export const DEFAULT_DISCLAIMER =
  "Move Sketch is an exercise illustration and documentation aid. All exercises must be reviewed and approved by the qualified professional before being given to a client.";

export const DEFAULT_CLINIC_PREFERENCES = {
  brandColor: "#111827",
  pdfFooter: "Created with MoveSketch.",
  defaultSets: "3",
  defaultReps: "10–12",
  defaultFrequency: "Daily",
  defaultPdfStyle: "sketch_notebook" as PdfStyle,
  sketchDetail: "standard" as SketchDetail,
  textDetail: "standard" as TextDetail,
  conservativeMode: true,
  defaultShareExpiryDays: 30,
  omitHandoutLabelOnShare: false,
} as const;
