import { describe, expect, it } from "vitest";
import { validateHandoutLabel, handoutLabelForDisplay } from "./handout-label";

describe("validateHandoutLabel", () => {
  it("allows empty", () => {
    expect(validateHandoutLabel("").ok).toBe(true);
  });

  it("allows short initials", () => {
    const r = validateHandoutLabel("J.S.");
    expect(r.ok).toBe(true);
    expect(r.normalized).toBe("J.S.");
  });

  it("blocks long strings", () => {
    expect(validateHandoutLabel("Jonathan Smith").ok).toBe(false);
  });

  it("blocks email-like", () => {
    expect(validateHandoutLabel("a@b.co").ok).toBe(false);
  });

  it("blocks long digit runs", () => {
    expect(validateHandoutLabel("010199").ok).toBe(false);
  });

  it("warns on two words", () => {
    const r = validateHandoutLabel("Jo Sm");
    expect(r.ok).toBe(true);
    expect(r.warning).toBeTruthy();
  });
});

describe("handoutLabelForDisplay", () => {
  it("omits on share when setting enabled", () => {
    expect(handoutLabelForDisplay("JS", true, true)).toBeUndefined();
  });

  it("shows valid label on PDF", () => {
    expect(handoutLabelForDisplay("JS", false, false)).toBe("JS");
  });
});
