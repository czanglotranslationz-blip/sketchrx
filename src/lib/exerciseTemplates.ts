/**
 * Clinical exercise template library.
 *
 * Templates provide safe, clinically-reviewed defaults that are fed to the
 * GPT model as context. The AI adapts phrasing naturally but the core
 * parameters (dosage, key points, progressions) stay within the template
 * bounds — preventing hallucination and ensuring consistency.
 *
 * Add new templates here as the library grows. Each entry must have at
 * minimum: name, bodyArea, keyPoints, sets, frequency.
 */

import type { BodyArea } from "@/types/exercise";
import { normalizeExerciseName } from "@/lib/exerciseMatching";

export type ExerciseTemplate = {
  /** Canonical exercise name (lowercase) */
  name: string;
  /** Aliases that should resolve to this template */
  aliases?: string[];
  bodyArea: BodyArea;
  defaultGoals: string[];
  keyPoints: string[];
  sets: string;
  reps?: string;
  time?: string;
  frequency: string;
  progressions: string[];
  regressions: string[];
  safetyNote?: string;
};

export const EXERCISE_TEMPLATES: ExerciseTemplate[] = [
  // ── ANKLE / FOOT ────────────────────────────────────────────────────────────
  {
    name: "calf raise",
    aliases: ["heel raise", "standing calf raise"],
    bodyArea: "Ankle/Foot",
    defaultGoals: ["calf strength", "ankle stability", "push-off power"],
    keyPoints: [
      "Rise up onto the balls of both feet",
      "Lower slowly over 3 seconds",
      "Keep weight even across both feet",
    ],
    sets: "3",
    reps: "15",
    frequency: "Daily",
    progressions: ["Single-leg calf raise", "Calf raise off a step (full range)"],
    regressions: ["Seated calf raise", "Use wall for balance support"],
  },
  {
    name: "ankle pumps",
    aliases: ["ankle circles", "ankle dorsiflexion"],
    bodyArea: "Ankle/Foot",
    defaultGoals: ["ankle mobility", "circulation", "swelling reduction"],
    keyPoints: [
      "Move only at the ankle — keep the knee still",
      "Full range: toes up as far as comfortable, then point down",
      "Perform smoothly and without pain",
    ],
    sets: "3",
    reps: "20",
    frequency: "Hourly if swollen, otherwise 3× daily",
    progressions: ["Resisted ankle dorsiflexion with band", "Standing ankle circles"],
    regressions: ["Smaller range if swollen"],
  },
  {
    name: "single leg stand",
    aliases: ["single leg stance", "SLS", "one leg stand"],
    bodyArea: "Ankle/Foot",
    defaultGoals: ["balance", "proprioception", "ankle stability"],
    keyPoints: [
      "Stand on one leg with a slight bend in the knee",
      "Keep hips level — don't let one side drop",
      "Focus on a fixed point ahead",
      "Use support only if needed",
    ],
    sets: "3",
    time: "20–30 seconds",
    frequency: "Daily",
    progressions: ["Eyes closed", "Head turns", "On foam pad", "Mini squats on one leg"],
    regressions: ["Fingertip touch on wall", "Shorter hold time"],
  },

  // ── KNEE ────────────────────────────────────────────────────────────────────
  {
    name: "quad set",
    aliases: ["quadriceps set", "quad activation"],
    bodyArea: "Knee",
    defaultGoals: ["quadriceps activation", "post-operative rehab"],
    keyPoints: [
      "Lie flat with leg straight",
      "Tighten the thigh muscle by pushing the back of your knee into the floor",
      "Hold for 5 seconds before releasing",
    ],
    sets: "3",
    reps: "10",
    time: "5-second holds",
    frequency: "3–4× daily",
    progressions: ["Short arc quad (SAQ)", "Straight leg raise"],
    regressions: ["Supported position — towel under knee"],
    safetyNote: "Suitable early post-op. Stop if sharp pain.",
  },
  {
    name: "straight leg raise",
    aliases: ["SLR", "straight leg lift"],
    bodyArea: "Knee",
    defaultGoals: ["quadriceps strength", "hip flexor activation"],
    keyPoints: [
      "Tighten the thigh before lifting — keep the knee straight throughout",
      "Raise to the height of the opposite bent knee",
      "Lower slowly over 3 seconds",
    ],
    sets: "3",
    reps: "10–15",
    frequency: "Daily",
    progressions: ["Add ankle weight (0.5–1 kg)", "Resisted with band"],
    regressions: ["Quad set before progressing to SLR"],
  },
  {
    name: "wall squat",
    aliases: ["wall sit", "wall slide squat"],
    bodyArea: "Knee",
    defaultGoals: ["quadriceps endurance", "VMO activation"],
    keyPoints: [
      "Feet hip-width apart, slightly in front of the wall",
      "Lower until knees are at 60–90° — do not go past toes",
      "Keep weight through heels",
      "Knee aligned over second toe",
    ],
    sets: "3",
    time: "20–45 seconds",
    frequency: "Daily",
    progressions: ["Deeper squat", "Single-leg wall squat", "Add resistance band above knees"],
    regressions: ["Shallow squat (30°)", "Shorten hold time"],
  },
  {
    name: "terminal knee extension",
    aliases: ["TKE", "terminal knee ext"],
    bodyArea: "Knee",
    defaultGoals: ["VMO activation", "knee extension control"],
    keyPoints: [
      "Loop band just above the knee",
      "Start with slight knee bend, then fully straighten against the band",
      "Squeeze quads at full extension",
    ],
    sets: "3",
    reps: "15",
    frequency: "Daily",
    progressions: ["Increase band resistance", "Single-leg TKE"],
    regressions: ["Quad set in sitting"],
  },
  {
    name: "step up",
    aliases: ["step ups", "stair step up"],
    bodyArea: "Knee",
    defaultGoals: ["quadriceps strength", "functional lower limb"],
    keyPoints: [
      "Lead with the exercising leg",
      "Push through the heel to straighten up",
      "Lower the trailing foot slowly — control the descent",
      "Keep the knee in line with the second toe",
    ],
    sets: "3",
    reps: "10–12",
    frequency: "Daily",
    progressions: ["Higher step", "Weighted step up", "Step up with knee drive"],
    regressions: ["Lower step height", "Use handrail"],
  },

  // ── HIP ─────────────────────────────────────────────────────────────────────
  {
    name: "clamshell",
    aliases: ["clam shell", "hip abduction clam"],
    bodyArea: "Hip",
    defaultGoals: ["hip abductor strength", "glute medius activation", "pelvis stability"],
    keyPoints: [
      "Lie on your side, hips stacked, knees bent to 45°",
      "Rotate the top knee upward like a clamshell opening",
      "Keep hips still — no rolling back",
    ],
    sets: "3",
    reps: "15",
    frequency: "Daily",
    progressions: ["Add resistance band above knees", "Side-lying hip abduction (straight leg)"],
    regressions: ["Smaller range of motion"],
  },
  {
    name: "glute bridge",
    aliases: ["hip bridge", "supine bridge"],
    bodyArea: "Hip",
    defaultGoals: ["glute strength", "hip extension", "lower back support"],
    keyPoints: [
      "Feet flat, hip-width apart",
      "Drive through heels to lift the hips",
      "Squeeze glutes at the top — hold 2 seconds",
      "Lower slowly — don't drop",
    ],
    sets: "3",
    reps: "12–15",
    frequency: "Daily",
    progressions: ["Single-leg bridge", "Bridge with resistance band", "Bridge on unstable surface"],
    regressions: ["Partial range bridge", "Feet elevated if knee pain"],
  },
  {
    name: "hip abduction",
    aliases: ["sidelying hip abduction", "hip abductor"],
    bodyArea: "Hip",
    defaultGoals: ["hip abductor strength", "glute medius"],
    keyPoints: [
      "Keep the top leg straight",
      "Lift to hip height — not higher",
      "Do not let the pelvis tilt forward",
    ],
    sets: "3",
    reps: "15",
    frequency: "Daily",
    progressions: ["Add ankle weight", "Standing hip abduction with band"],
    regressions: ["Bent-knee abduction"],
  },

  // ── SPINE ───────────────────────────────────────────────────────────────────
  {
    name: "bird dog",
    aliases: ["bird-dog", "quadruped arm leg raise"],
    bodyArea: "Spine",
    defaultGoals: ["core stability", "lumbar control", "multifidus activation"],
    keyPoints: [
      "Start on all fours — neutral spine",
      "Extend opposite arm and leg simultaneously",
      "Keep hips level — no rotation",
      "Hold 3–5 seconds, lower with control",
    ],
    sets: "3",
    reps: "8 each side",
    frequency: "Daily",
    progressions: ["Hold longer (8–10s)", "Add weight to wrist/ankle", "On unstable surface"],
    regressions: ["Arm only, then leg only before combining"],
  },
  {
    name: "dead bug",
    aliases: ["deadbug"],
    bodyArea: "Spine",
    defaultGoals: ["deep core stability", "anti-extension control"],
    keyPoints: [
      "Lower back pressed gently into the floor throughout",
      "Opposite arm and leg lower slowly — 5 second count",
      "Breathe out as you lower",
      "Stop if lower back lifts",
    ],
    sets: "3",
    reps: "6–8 each side",
    frequency: "Daily",
    progressions: ["Add resistance band", "Hold at bottom for 3 seconds"],
    regressions: ["Leg only (knees bent)", "Arm only"],
  },
  {
    name: "plank",
    aliases: ["forearm plank", "prone plank"],
    bodyArea: "Spine",
    defaultGoals: ["core endurance", "spinal stability"],
    keyPoints: [
      "Body forms a straight line from head to heels",
      "Gently pull the navel toward the spine",
      "Do not let hips sag or poke upward",
      "Breathe steadily throughout",
    ],
    sets: "3",
    time: "20–30 seconds",
    frequency: "Daily",
    progressions: ["Longer hold", "High plank (extended arms)", "Plank with leg lift"],
    regressions: ["Knee plank", "Shorter hold time"],
  },
  {
    name: "cervical retraction",
    aliases: ["chin tuck", "neck retraction", "neck tuck"],
    bodyArea: "Spine",
    defaultGoals: ["cervical posture", "deep neck flexor activation"],
    keyPoints: [
      "Gently draw the chin straight back — 'make a double chin'",
      "Keep eyes level — do not nod down",
      "Hold 3–5 seconds",
    ],
    sets: "3",
    reps: "10",
    frequency: "Hourly if at a desk",
    progressions: ["Add gentle overpressure with fingers", "Standing retraction with head nod"],
    regressions: ["Lying on back — gravity-assisted retraction"],
  },
  {
    name: "thoracic extension",
    aliases: ["thoracic mobility", "upper back extension", "thoracic foam roller"],
    bodyArea: "Spine",
    defaultGoals: ["thoracic mobility", "posture improvement"],
    keyPoints: [
      "Support the head with interlaced hands",
      "Extend gently over the foam roller — feel a stretch across the mid-back",
      "Do not force — use your bodyweight only",
    ],
    sets: "2",
    reps: "5 extensions per segment",
    frequency: "Daily",
    progressions: ["Seated thoracic rotation", "Foam roller cat-cow"],
    regressions: ["Smaller range", "Rolled towel instead of foam roller"],
  },
  {
    name: "pallof press",
    aliases: ["pallof", "pal off press"],
    bodyArea: "Spine",
    defaultGoals: ["anti-rotation core stability", "oblique activation"],
    keyPoints: [
      "Band anchored at chest height",
      "Stand side-on to the anchor point",
      "Press arms straight out — resist rotation",
      "Hold 2–3 seconds before returning",
    ],
    sets: "3",
    reps: "10 each side",
    frequency: "3× per week",
    progressions: ["Kneeling pallof press", "Half-kneeling pallof press"],
    regressions: ["Lighter band resistance", "Shorter hold"],
  },

  // ── SHOULDER ────────────────────────────────────────────────────────────────
  {
    name: "shoulder external rotation",
    aliases: ["ER", "shoulder ER", "rotator cuff ER"],
    bodyArea: "Shoulder",
    defaultGoals: ["rotator cuff strength", "shoulder stability"],
    keyPoints: [
      "Upper arm stays against your side — only the forearm rotates",
      "Rotate outward to about 45–60°",
      "Lower slowly over 3 seconds",
    ],
    sets: "3",
    reps: "12–15",
    frequency: "Daily",
    progressions: ["Increase resistance band", "90° abducted ER"],
    regressions: ["Lighter band", "Towel roll under armpit"],
  },
  {
    name: "shoulder pendulum",
    aliases: ["pendulum exercise", "Codman pendulum"],
    bodyArea: "Shoulder",
    defaultGoals: ["shoulder mobility", "pain relief", "early post-op range"],
    keyPoints: [
      "Lean forward, supported on the uninjured arm",
      "Let the injured arm hang freely",
      "Use body sway to create gentle circular motion — no muscle effort",
    ],
    sets: "3",
    time: "1–2 minutes",
    frequency: "3× daily",
    progressions: ["Larger circles", "Add small weight (0.5 kg)"],
    regressions: ["Smaller circles", "Forward–backward motion only"],
    safetyNote: "Early post-op and frozen shoulder. Stop if sharp pain.",
  },
  {
    name: "wall push up",
    aliases: ["wall press up"],
    bodyArea: "Shoulder",
    defaultGoals: ["scapular stabiliser strength", "pectoralis activation"],
    keyPoints: [
      "Hands slightly wider than shoulder width",
      "Keep body straight — don't sag at the hips",
      "Squeeze shoulder blades together as you push away from the wall",
    ],
    sets: "3",
    reps: "12–15",
    frequency: "Daily",
    progressions: ["Decline push up", "Full floor push up"],
    regressions: ["Hands higher on the wall (less load)"],
  },

  // ── ELBOW ───────────────────────────────────────────────────────────────────
  {
    name: "wrist curl",
    aliases: ["wrist flexion curl", "forearm curl"],
    bodyArea: "Elbow",
    defaultGoals: ["wrist flexor strength", "grip endurance"],
    keyPoints: [
      "Forearm resting on your thigh or a table",
      "Only move at the wrist",
      "Lower slowly — 3 second eccentric",
    ],
    sets: "3",
    reps: "15",
    frequency: "Daily",
    progressions: ["Increase dumbbell weight", "Eccentric-only wrist curls"],
    regressions: ["Lighter weight or no weight"],
  },
  {
    name: "bicep curl",
    aliases: ["bicep curls", "elbow flexion curl"],
    bodyArea: "Elbow",
    defaultGoals: ["elbow flexor strength", "functional arm strength"],
    keyPoints: [
      "Upper arm stays still against your side",
      "Curl through full range",
      "Lower slowly — 3 second descent",
    ],
    sets: "3",
    reps: "10–12",
    frequency: "3× per week",
    progressions: ["Increase load", "Hammer curl", "Concentration curl"],
    regressions: ["Lighter dumbbell", "Band-assisted"],
  },

  // ── WRIST / HAND ─────────────────────────────────────────────────────────────
  {
    name: "grip strengthening",
    aliases: ["grip exercise", "putty exercise", "hand squeeze"],
    bodyArea: "Wrist/Hand",
    defaultGoals: ["grip strength", "hand function"],
    keyPoints: [
      "Squeeze the putty or ball firmly",
      "Hold 3–5 seconds",
      "Release slowly",
    ],
    sets: "3",
    reps: "10–15",
    frequency: "Daily",
    progressions: ["Firmer putty", "Pinch grip exercises"],
    regressions: ["Softer putty", "Shorter holds"],
  },
];

// ─── Template lookup ──────────────────────────────────────────────────────────

/**
 * Finds the best matching template for a given exercise name.
 * Returns undefined if no reasonable match is found.
 */
export function findExerciseTemplate(
  exerciseName: string,
): ExerciseTemplate | undefined {
  const lower = exerciseName.toLowerCase().trim();
  const normalized = normalizeExerciseName(exerciseName);

  // Exact or alias match first
  for (const tpl of EXERCISE_TEMPLATES) {
    if (
      lower.includes(tpl.name) ||
      tpl.name.includes(lower) ||
      normalized.includes(tpl.name) ||
      tpl.name.includes(normalized)
    ) {
      return tpl;
    }
    if (
      tpl.aliases?.some((a) => {
        const al = a.toLowerCase();
        return (
          lower.includes(al) ||
          al.includes(lower) ||
          normalized.includes(al.replace(/\s+/g, "")) ||
          normalized.includes(al)
        );
      })
    ) {
      return tpl;
    }
  }

  // Token overlap fallback
  const inputTokens = new Set(normalized.split(/\s+/).filter((t) => t.length > 2));
  let bestScore = 0;
  let bestTemplate: ExerciseTemplate | undefined;

  for (const tpl of EXERCISE_TEMPLATES) {
    const tplTokens = new Set(tpl.name.split(/\s+/).filter((t) => t.length > 2));
    let shared = 0;
    for (const t of inputTokens) {
      if (tplTokens.has(t)) shared++;
    }
    const score = shared / Math.max(inputTokens.size, tplTokens.size);
    if (score > bestScore && score >= 0.5) {
      bestScore = score;
      bestTemplate = tpl;
    }
  }

  return bestTemplate;
}
