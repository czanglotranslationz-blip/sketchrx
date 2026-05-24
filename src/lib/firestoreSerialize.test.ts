import { describe, expect, it } from "vitest";
import { stripUndefinedFields } from "@/lib/firestore";

describe("stripUndefinedFields", () => {
  it("removes undefined values so Firestore writes succeed", () => {
    expect(
      stripUndefinedFields({
        name: "Clamshell",
        keyPoints: undefined,
        progressions: ["Harder"],
        regressions: undefined,
      }),
    ).toEqual({
      name: "Clamshell",
      progressions: ["Harder"],
    });
  });

  it("keeps null and empty string values", () => {
    expect(
      stripUndefinedFields({
        notes: "",
        tags: null,
      }),
    ).toEqual({
      notes: "",
      tags: null,
    });
  });
});
