/** Max characters for optional handout label (initials / short desk label). */
export const HANDOUT_LABEL_MAX_LENGTH = 8;

export type HandoutLabelValidation = {
  ok: boolean;
  /** Hard block — do not save or display. */
  error?: string;
  /** Soft warning — user may confirm and continue. */
  warning?: string;
  /** Normalised value to store (trimmed, collapsed spaces). */
  normalized: string;
};

const EMAIL_LIKE = /[^\s@]+@[^\s@]+\.[^\s@]+/;
const LONG_DIGIT_RUN = /\d{6,}/;

export function normalizeHandoutLabel(input: string): string {
  return input.trim().replace(/\s+/g, " ");
}

/**
 * Validates optional handout label — initials or short label only, not full names / DOB.
 */
export function validateHandoutLabel(raw: string): HandoutLabelValidation {
  const normalized = normalizeHandoutLabel(raw);
  if (!normalized) {
    return { ok: true, normalized: "" };
  }

  if (normalized.length > HANDOUT_LABEL_MAX_LENGTH) {
    return {
      ok: false,
      normalized,
      error: `Use at most ${HANDOUT_LABEL_MAX_LENGTH} characters (e.g. initials).`,
    };
  }

  if (EMAIL_LIKE.test(normalized)) {
    return {
      ok: false,
      normalized,
      error: "Do not enter an email address.",
    };
  }

  if (LONG_DIGIT_RUN.test(normalized)) {
    return {
      ok: false,
      normalized,
      error: "Do not enter dates of birth or long numbers.",
    };
  }

  const spaceCount = (normalized.match(/ /g) ?? []).length;
  if (spaceCount > 1) {
    return {
      ok: false,
      normalized,
      error: "Use initials or a very short label only — not a full name.",
    };
  }

  const wordCount = normalized.split(" ").length;
  if (wordCount > 2) {
    return {
      ok: false,
      normalized,
      error: "Use initials or a very short label only — not a full name.",
    };
  }

  let warning: string | undefined;
  if (wordCount === 2 || normalized.length > 4) {
    warning =
      "This looks longer than initials. Use something like J.S. only — not a full name or date of birth.";
  }

  return { ok: true, normalized, warning };
}

/** Label safe to show on PDF / share (passes validation). */
export function handoutLabelForDisplay(
  patientLabel: string | undefined | null,
  omitOnShare?: boolean,
  forShare?: boolean,
): string | undefined {
  if (forShare && omitOnShare) return undefined;
  if (!patientLabel?.trim()) return undefined;
  const v = validateHandoutLabel(patientLabel);
  if (!v.ok || !v.normalized) return undefined;
  return v.normalized;
}
