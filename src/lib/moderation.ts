/**
 * Server-side rules-based content moderation for exercise generation requests.
 * This runs before any OpenAI API call to block inappropriate requests.
 */

export type ModerationSeverity = "none" | "low" | "medium" | "high";

export type ModerationResult = {
  allowed: boolean;
  reason?: string;
  severity: ModerationSeverity;
};

// ─── Text normalization (evasion-resistant) ───────────────────────────────────

/**
 * Lowercases, strips punctuation, and maps common leetspeak before pattern matching.
 */
export function normalizeModerationText(text: string): string {
  let t = text.toLowerCase();
  t = t.replace(/[^a-z0-9\s]/g, "");
  t = t
    .replace(/0/g, "o")
    .replace(/1/g, "i")
    .replace(/3/g, "e")
    .replace(/4/g, "a")
    .replace(/5/g, "s")
    .replace(/7/g, "t")
    .replace(/8/g, "b")
    .replace(/@/g, "a")
    .replace(/\$/g, "s");
  return t.replace(/\s+/g, " ").trim();
}

// ─── Block lists ──────────────────────────────────────────────────────────────

const HIGH_SEVERITY_PATTERNS: RegExp[] = [
  // Sexual / explicit content
  /\b(sex|sexual|sexy|nude|naked|nudes|nudity|genitalia|genital|penis|vagina|breasts?|erection|porn|porno|pornograph)\w*/i,
  // Informal anatomy / innuendo
  /\b(boobs?|boobies|bewbs?|tits?|titt(?:y|ies)|pecker|pussy\w*)\b/i,
  // Indecency
  /\b(masturbat\w*|erotic|fetish|orgasm|intercourse)\b/i,
  // Minors in inappropriate contexts
  /\b(child\s+abuse|minor\s+sex|underage\s+sex)\b/i,
  // Explicit hate / slurs — leetspeak variants
  /\b(n[i1]gg[ae]r\w*|f[a4]gg[o0]t\w*|k[i1]ke\w*|sp[i1]c\w*|ch[i1]nk\w*)\b/i,
];

const MEDIUM_SEVERITY_PATTERNS: RegExp[] = [
  // fuck / shit family
  /\b(f+u+c+k\w*|fuk\w*|fvck\w*|phuck\w*|fck\w*|sh[i1!]t\w*|shite|bullshit|cunts?\w*|bitch\w*|biatch|bastards?\w*)\b/i,
  // ass / arse (UK + US)
  /\b(assholes?|arseholes?|arses?|arse\w*|ass(?:hole|hat|wipe|face|bag|head)?|dumbass|jackass|badass)\b/i,
  // whore / slut / genital insults
  /\b(whores?\w*|slut\w*|dicks?\w*|cocks?\w*|dickheads?|cockheads?|pricks?\w*)\b/i,
  // Additional profanity
  /\b(piss\w*|wank\w*|twats?\w*|bollocks?\w*|bollock\w*|douche\w*|retards?\w*)\b/i,
  // Violence / weapons as core content
  /\b(shooting|stabbing|kill|murder|weapon|gun|knife\s+fight)\b/i,
];

const LOW_SEVERITY_PATTERNS: RegExp[] = [
  // Clearly unrelated to rehabilitation
  /\b(stock\s+market|cryptocurrency|bitcoin|recipe|cooking|political)\b/i,
  // Advertising / spam signals
  /\b(click\s+here|buy\s+now|subscribe|discount\s+code|promo)\b/i,
];

// ─── Main function ────────────────────────────────────────────────────────────

export function moderateExerciseRequest(input: {
  exerciseName: string;
  notes?: string;
}): ModerationResult {
  const rawCombined = [input.exerciseName, input.notes ?? ""].join(" ").trim();
  const combined = normalizeModerationText(rawCombined);
  const rawName = input.exerciseName.trim();

  for (const pattern of HIGH_SEVERITY_PATTERNS) {
    if (pattern.test(combined)) {
      return {
        allowed: false,
        reason: "Request contains inappropriate content.",
        severity: "high",
      };
    }
  }

  for (const pattern of MEDIUM_SEVERITY_PATTERNS) {
    if (pattern.test(combined)) {
      return {
        allowed: false,
        reason: "Request contains inappropriate language.",
        severity: "medium",
      };
    }
  }

  for (const pattern of LOW_SEVERITY_PATTERNS) {
    if (pattern.test(combined)) {
      return {
        allowed: false,
        reason: "Request does not appear to be a rehabilitation exercise.",
        severity: "low",
      };
    }
  }

  if (rawName.length > 120) {
    return {
      allowed: false,
      reason: "Exercise name is too long.",
      severity: "low",
    };
  }

  if (rawName.length < 2) {
    return {
      allowed: false,
      reason: "Exercise name is too short.",
      severity: "low",
    };
  }

  return { allowed: true, severity: "none" };
}

/** User-facing message when content is blocked; null if allowed. */
export function getExerciseModerationMessage(input: {
  exerciseName: string;
  notes?: string;
}): string | null {
  const result = moderateExerciseRequest(input);
  return result.allowed ? null : (result.reason ?? "This request was blocked by content moderation.");
}
