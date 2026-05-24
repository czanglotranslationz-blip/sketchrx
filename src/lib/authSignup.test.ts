import { describe, expect, it } from "vitest";
import { isNewFirebaseAuthUser } from "@/lib/authSignup";

describe("isNewFirebaseAuthUser", () => {
  it("returns false when user is null", () => {
    expect(isNewFirebaseAuthUser(null)).toBe(false);
  });

  it("returns true when creation and last sign-in times match", () => {
    const t = "Sat, 01 Jan 2025 00:00:00 GMT";
    expect(
      isNewFirebaseAuthUser({
        metadata: { creationTime: t, lastSignInTime: t },
      } as never),
    ).toBe(true);
  });

  it("returns false for returning users", () => {
    expect(
      isNewFirebaseAuthUser({
        metadata: {
          creationTime: "Sat, 01 Jan 2025 00:00:00 GMT",
          lastSignInTime: "Sun, 02 Jan 2025 00:00:00 GMT",
        },
      } as never),
    ).toBe(false);
  });
});
