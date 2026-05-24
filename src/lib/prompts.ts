import type { BodyArea, Equipment, SketchStyle } from "@/types/exercise";
import type { SketchDetail, TextDetail } from "@/types/user";
import { findExerciseTemplate } from "@/lib/exerciseTemplates";
import { normalizeExerciseName } from "@/lib/exerciseMatching";

export type HandoutLayout = "two-panel-horizontal" | "vertical-steps" | "balance-instruction";

export type PanelCount = 1 | 2 | 3;

export type PromptInput = {
  exerciseName: string;
  bodyArea: BodyArea;
  equipment: Equipment;
  style: SketchStyle;
  /** Override inferred layout (optional). */
  layout?: HandoutLayout;
  /** Clinic AI settings — influence frame count and visual richness. */
  sketchDetail?: SketchDetail;
};

const STYLE_DESCRIPTORS: Record<SketchStyle, string> = {
  "Nostalgic sketch":
    "nostalgic hand-drawn stick-figure sketch, black pen on white paper, subtle sketch imperfections",
  "Clean clinical":
    "clean clinical stick-figure line art, precise black ink on white paper",
  "Stick man only":
    "minimalist stick figure, simple black lines on white paper, uncluttered",
};

const EQUIPMENT_CLAUSE: Partial<Record<Equipment, string>> = {
  "Resistance band":
    "Draw a simple resistance band around the relevant body part with slight curve showing tension. Band may use minimal blue pen shading only for the band.",
  Dumbbell:
    "Draw a simple hexagonal dumbbell in the figure's hand where appropriate.",
  Chair:
    "Include a simple chair outline for support or seated positioning.",
  Wall: "Include a simple vertical wall line for balance or wall-based exercises.",
  "Foam roller":
    "Include a simple foam roller cylinder under the relevant body part.",
  Ball: "Include a simple exercise ball where appropriate for the movement.",
};

const VERTICAL_STEP_PATTERN =
  /\b(clamshell|clam\s*shell|side\s*lying|sidelying|glute\s*bridge|dead\s*bug|bird\s*dog|hip\s*abduction|leg\s*raise|prone|supine|curl\s*up|pelvic\s*tilt)\b/i;

const BALANCE_PATTERN =
  /\b(single\s*leg|balance|tandem|stance|stand\s*on\s*one)\b/i;

/** Exercises best shown as one held position (not a movement sequence). */
const STATIC_POSE_PATTERN =
  /\b(hold|plank|wall\s*sit|wall\s*squat|stretch|isometric|pendulum|posture|static|sustained)\b/i;

const WALKING_PATTERN = /\b(walk|walking|walkout|walk\s*out|step\s*out|lunge)\b/i;

/**
 * True when the exercise is typically a single held pose rather than a multi-phase movement.
 */
export function inferStaticPose(exerciseName: string): boolean {
  const n = normalizeExerciseName(exerciseName);
  if (WALKING_PATTERN.test(n)) return false;
  if (STATIC_POSE_PATTERN.test(n)) return true;
  if (BALANCE_PATTERN.test(n)) return true;
  return false;
}

/**
 * Chooses composition hints (stacking vs side-by-side, floor line) from exercise name.
 */
export function inferHandoutLayout(exerciseName: string, bodyArea: BodyArea): HandoutLayout {
  const n = normalizeExerciseName(exerciseName);
  if (BALANCE_PATTERN.test(n)) return "balance-instruction";
  if (VERTICAL_STEP_PATTERN.test(n)) return "vertical-steps";
  if (bodyArea === "Spine" && /\b(cat|cow|rotation|flexion|extension)\b/i.test(n)) {
    return "vertical-steps";
  }
  return "two-panel-horizontal";
}

/**
 * Resolves how many stick-figure panels the image prompt should request.
 */
export function resolvePanelCount(
  exerciseName: string,
  bodyArea: BodyArea,
  sketchDetail: SketchDetail | undefined,
  layout?: HandoutLayout,
): PanelCount {
  const resolvedLayout = layout ?? inferHandoutLayout(exerciseName, bodyArea);
  const detail = sketchDetail ?? "standard";
  const isStatic = inferStaticPose(exerciseName);

  if (detail === "simple") return 1;
  if (detail === "detailed") return isStatic ? 1 : 3;
  // standard
  if (isStatic || resolvedLayout === "balance-instruction") return 1;
  return 2;
}

function layoutInstructions(panelCount: PanelCount, layout: HandoutLayout): string {
  if (panelCount === 1) {
    return (
      "LAYOUT: Single panel, one centred stick figure showing the key exercise position. " +
      "No phase labels, no START/FINISH boxes, no sequence arrows. " +
      "Show equipment or support (chair, wall line) only if required for the pose. " +
      "Include a horizontal floor line with light hatch marks when the figure is lying or seated on the ground."
    );
  }

  if (panelCount === 3) {
    return (
      "LAYOUT: Three panels in a horizontal strip: LEFT labelled START, CENTRE labelled MID, RIGHT labelled END or HOLD. " +
      "Short handwritten-style CAPS labels under each panel only — no other on-image text. " +
      "Curved arrows between panels showing movement progression. " +
      "Figures large and clear; minimal empty space between panels."
    );
  }

  // panelCount === 2
  switch (layout) {
    case "vertical-steps":
      return (
        "LAYOUT: Two stages stacked vertically on the LEFT: circled 1 with label START, circled 2 with label LIFT or FINISH. " +
        "Curved movement arrow between stages. " +
        "Short CAPS labels only — no bullet lists or paragraphs. " +
        "Include a horizontal floor line with light hatch marks when the figure is lying or seated on the ground."
      );
    case "balance-instruction":
      return (
        "LAYOUT: Two small panels side by side — LEFT labelled START, RIGHT labelled FINISH — showing weight shift or correction. " +
        "Short CAPS labels only. Optional stability arrow between panels."
      );
    default:
      return (
        "LAYOUT: Two panels side by side: LEFT labelled START in a small box, RIGHT labelled FINISH in a small box. " +
        "Curved movement arrow between panels showing direction of motion. " +
        "Short handwritten-style CAPS labels under each panel only — no other on-image text."
      );
  }
}

function masterStyleBlock(styleDesc: string, panelCount: PanelCount): string {
  const frameNote =
    panelCount === 1
      ? "one stick figure"
      : panelCount === 2
        ? "two stick figures showing movement phases"
        : "three stick figures showing movement phases";

  return (
    `Create a physiotherapy movement demonstration illustration in ${styleDesc}. ` +
    `Show ${frameNote} only — this is a visual demo asset, not a printed instruction handout. ` +
    "STYLE: black ink pen drawing on pure white paper; hand-drawn stick figure with rounded head and dot eyes; " +
    "thin black lines; expressive minimal posture; no realistic anatomy; no muscles; no gym environment; no photorealism. " +
    "Use minimal blue pen accents ONLY for resistance bands or primary movement arrows if needed. " +
    "ON-IMAGE TEXT: only short phase labels (e.g. START, MID, END, HOLD, LIFT) where panels require them — no titles, bullet lists, dosage, key points, coaching boxes, or paragraphs. " +
    "Do not render the exercise name, target area, or patient instructions on the image. " +
    "Professional, uncluttered, suitable for scaling in a mobile app and PDF."
  );
}

function buildExerciseContextBlock(
  exerciseName: string,
  bodyArea: BodyArea,
  templateGoals?: string[],
): string {
  return (
    `MOVEMENT CONTEXT (do not render as on-image text): "${exerciseName}" for the ${bodyArea} area. ` +
    (templateGoals?.length ? `Clinical focus: ${templateGoals.join(", ")}. ` : "") +
    "Draw accurate stick-figure posture and equipment for this movement."
  );
}

/**
 * Builds the OpenAI image prompt for a pose-sequence illustration (figures only).
 */
export function buildExerciseImagePrompt(input: PromptInput): string {
  const { exerciseName, bodyArea, equipment, style, layout: layoutOverride, sketchDetail } =
    input;

  const template = findExerciseTemplate(exerciseName);
  const layout = layoutOverride ?? inferHandoutLayout(exerciseName, bodyArea);
  const panelCount = resolvePanelCount(exerciseName, bodyArea, sketchDetail, layout);
  const styleDesc = STYLE_DESCRIPTORS[style];

  const equipmentClause =
    equipment !== "None" && EQUIPMENT_CLAUSE[equipment]
      ? EQUIPMENT_CLAUSE[equipment]!
      : "";

  const exerciseBlock = buildExerciseContextBlock(
    exerciseName,
    bodyArea,
    template?.defaultGoals,
  );

  const sketchClause = buildSketchDetailClause(sketchDetail, panelCount);

  const parts = [
    masterStyleBlock(styleDesc, panelCount),
    layoutInstructions(panelCount, layout),
    exerciseBlock,
    equipmentClause,
    sketchClause,
    "Do not add extra people, logos, watermarks, or gym backgrounds. " +
      "Output one illustration asset for a digital exercise library; all patient instructions are provided separately.",
  ].filter(Boolean);

  return parts.join(" ");
}

/**
 * Optional image prompt supplement for visual richness (not on-image instructional text).
 */
export function buildSketchDetailClause(
  detail: SketchDetail | undefined,
  panelCount: PanelCount,
): string {
  if (!detail || detail === "standard") return "";
  if (detail === "simple") {
    return "Keep the composition minimal: one figure only, no labels, no arrows unless essential for equipment.";
  }
  if (panelCount === 1) {
    return (
      "Add subtle visual cues for form: light posture arrows or equipment emphasis only — no text labels or notes."
    );
  }
  return (
    "Emphasise clear directional arrows between panels and accurate equipment detail. " +
    "No extra text beyond phase labels."
  );
}

/**
 * Returns a text-generation system instruction suffix for conservative clinical mode.
 */
export function buildConservativeClause(): string {
  return (
    "Important clinical guidance: phrase all dosage as a draft suggestion only " +
    "(e.g. 'approx. X sets × Y reps — confirm with your clinician'). " +
    "Avoid aggressive progressions or high-load recommendations. " +
    "Do not make diagnosis or treatment claims. " +
    "Include a brief clinician review reminder in the instructions."
  );
}

/**
 * Returns a text-generation suffix that adjusts instruction depth based on textDetail.
 */
export function buildTextDetailClause(detail: TextDetail | undefined): string {
  if (!detail || detail === "standard") return "";
  if (detail === "brief") {
    return (
      "Write concise, patient-friendly instructions only. " +
      "Use short sentences. Omit progressions, regressions, and clinical review notes."
    );
  }
  return (
    "Provide thorough instructions: include setup, movement cues, common errors to avoid, " +
    "one progression, one regression, and a clinician review reminder."
  );
}

/**
 * Suggested text instructions for storage/PDF (editable layer below the image).
 */
export function buildSuggestedInstructions(
  exerciseName: string,
  bodyArea: BodyArea,
  fallbackByArea: Record<BodyArea, string[]>,
): string[] {
  const template = findExerciseTemplate(exerciseName);
  if (template?.keyPoints?.length) {
    const lines = [...template.keyPoints];
    lines.push("Stop if you feel sharp pain.");
    return lines;
  }
  return fallbackByArea[bodyArea] ?? fallbackByArea.General;
}
