import { describe, expect, it } from "vitest";
import { messageForGenerateExerciseError } from "@/lib/generateApiErrors";

describe("messageForGenerateExerciseError", () => {
  it("maps email_not_verified", () => {
    expect(messageForGenerateExerciseError({ code: "email_not_verified" })).toContain("Verify");
  });

  it("maps app_check_required", () => {
    expect(messageForGenerateExerciseError({ code: "app_check_required" })).toContain("verify");
  });

  it("maps app_check_invalid", () => {
    expect(messageForGenerateExerciseError({ code: "app_check_invalid" })).toContain("verification");
  });
});
