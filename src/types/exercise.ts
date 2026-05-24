export type BodyArea =
  | "Shoulder"
  | "Elbow"
  | "Wrist/Hand"
  | "Hip"
  | "Knee"
  | "Ankle/Foot"
  | "Spine"
  | "General";

export type Equipment =
  | "None"
  | "Resistance band"
  | "Dumbbell"
  | "Chair"
  | "Wall"
  | "Foam roller"
  | "Ball";

export type SketchStyle = "Nostalgic sketch" | "Clean clinical" | "Stick man only";

export type ExerciseStatus = "draft" | "approved" | "archived";

/** Firestore location. Omitted = `sharedExercises` (current default). */
export type ExerciseStorage = "shared" | "legacy";

export type ExerciseAttachment = {
  id: string;
  label: string;
  url: string;
  type: "video" | "website" | "other";
  clinicianApproved: boolean;
  createdAt: Date;
};

export type ExerciseSafetyFlags = {
  moderationPassed: boolean;
  blockedReason?: string;
  reviewedByClinician: boolean;
};

export type Exercise = {
  id: string;
  name: string;
  normalizedName: string;
  canonicalKey?: string;
  bodyArea: BodyArea;
  equipment: Equipment;
  style: SketchStyle;
  imageUrl: string;
  prompt: string;
  instructions: string[];
  keyPoints?: string[];
  sets: string;
  reps: string;
  time?: string;
  frequency: string;
  progressions?: string[];
  regressions?: string[];
  notes: string;
  attachments?: ExerciseAttachment[];
  status: ExerciseStatus;
  approved: boolean;
  safety?: ExerciseSafetyFlags;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
  /** Set when loaded from `clinics/{userId}/exercises` (pre-migration path). */
  storage?: ExerciseStorage;
  /** Optional clinical organisation tags (e.g. "Shoulder", "Post-op"). */
  tags?: string[];
  /** Optional folder/category label for grouping exercises. */
  folder?: string;
};

export type AiGenerationOptions = {
  instructions: boolean;
  keyPoints: boolean;
  progressions: boolean;
  dosage: boolean;
};

export const DEFAULT_AI_OPTIONS: AiGenerationOptions = {
  instructions: true,
  keyPoints: true,
  progressions: false,
  dosage: false,
};

export const BODY_AREAS: BodyArea[] = [
  "Shoulder",
  "Elbow",
  "Wrist/Hand",
  "Hip",
  "Knee",
  "Ankle/Foot",
  "Spine",
  "General",
];

export const EQUIPMENT_OPTIONS: Equipment[] = [
  "None",
  "Resistance band",
  "Dumbbell",
  "Chair",
  "Wall",
  "Foam roller",
  "Ball",
];

export const SKETCH_STYLES: SketchStyle[] = [
  "Nostalgic sketch",
  "Clean clinical",
  "Stick man only",
];

/** Clinical organisation tags — separate from body-area anatomy labels. */
export const CLINICAL_TAGS = [
  "Shoulder",
  "Knee",
  "Hip",
  "Ankle",
  "Spine",
  "Neuro",
  "Sports",
  "Post-op",
  "Balance",
  "Strength",
  "Mobility",
  "Tendon",
  "Paediatric",
  "Older adult",
] as const;

export type ClinicalTag = (typeof CLINICAL_TAGS)[number];
