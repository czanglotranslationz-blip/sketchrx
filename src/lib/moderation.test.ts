import { describe, expect, it } from "vitest";
import {
  getExerciseModerationMessage,
  moderateExerciseRequest,
  normalizeModerationText,
} from "./moderation";

describe("normalizeModerationText", () => {
  it("strips punctuation and maps leetspeak", () => {
    expect(normalizeModerationText("b.o.o.b")).toBe("boob");
    expect(normalizeModerationText("4rs3")).toBe("arse");
    expect(normalizeModerationText("f@ck")).toBe("fck");
  });
});

describe("moderateExerciseRequest", () => {
  it("blocks reported inappropriate exercise names", () => {
    expect(moderateExerciseRequest({ exerciseName: "boob squeezing" }).allowed).toBe(false);
    expect(moderateExerciseRequest({ exerciseName: "arse thrusts" }).allowed).toBe(false);
  });

  it("blocks profanity derivatives", () => {
    expect(moderateExerciseRequest({ exerciseName: "fucking hip bridge" }).allowed).toBe(false);
    expect(moderateExerciseRequest({ exerciseName: "bullshit stretch" }).allowed).toBe(false);
    expect(moderateExerciseRequest({ exerciseName: "dumbass walk" }).allowed).toBe(false);
    expect(moderateExerciseRequest({ exerciseName: "wanker curls" }).allowed).toBe(false);
  });

  it("blocks leetspeak evasions", () => {
    expect(moderateExerciseRequest({ exerciseName: "b00b squeeze" }).allowed).toBe(false);
    expect(moderateExerciseRequest({ exerciseName: "sh1t squat" }).allowed).toBe(false);
  });

  it("blocks inappropriate notes", () => {
    expect(
      moderateExerciseRequest({
        exerciseName: "Hip thrust",
        notes: "like a slutty warm up",
      }).allowed,
    ).toBe(false);
  });

  it("allows legitimate rehabilitation names", () => {
    expect(moderateExerciseRequest({ exerciseName: "Clam shell exercise" }).allowed).toBe(true);
    expect(moderateExerciseRequest({ exerciseName: "Hip thrust" }).allowed).toBe(true);
    expect(moderateExerciseRequest({ exerciseName: "Passive knee flexion" }).allowed).toBe(true);
  });

  it("does not false-positive on ass inside longer words", () => {
    expect(moderateExerciseRequest({ exerciseName: "massage stroke" }).allowed).toBe(true);
    expect(moderateExerciseRequest({ exerciseName: "class IV mobilisation" }).allowed).toBe(true);
  });
});

describe("getExerciseModerationMessage", () => {
  it("returns null when allowed", () => {
    expect(getExerciseModerationMessage({ exerciseName: "Hip thrust" })).toBeNull();
  });

  it("returns reason when blocked", () => {
    expect(getExerciseModerationMessage({ exerciseName: "arse thrusts" })).toMatch(
      /inappropriate language/i,
    );
  });
});
