import { describe, it, expect } from "vitest";
import {
  buildExerciseImagePrompt,
  inferStaticPose,
  resolvePanelCount,
} from "./prompts";

const baseInput = {
  exerciseName: "Glute bridge",
  bodyArea: "Hip" as const,
  equipment: "None" as const,
  style: "Nostalgic sketch" as const,
};

describe("inferStaticPose", () => {
  it("detects holds and stretches", () => {
    expect(inferStaticPose("Wall sit")).toBe(true);
    expect(inferStaticPose("Hamstring stretch")).toBe(true);
    expect(inferStaticPose("Shoulder pendulum")).toBe(true);
  });

  it("detects balance without walking", () => {
    expect(inferStaticPose("Single leg balance")).toBe(true);
  });

  it("excludes walking movements", () => {
    expect(inferStaticPose("Pallof walk out")).toBe(false);
  });
});

describe("resolvePanelCount", () => {
  it("simple always returns 1", () => {
    expect(resolvePanelCount("Squat", "Knee", "simple")).toBe(1);
  });

  it("detailed returns 3 for dynamic exercises", () => {
    expect(resolvePanelCount("Pallof walk out", "Spine", "detailed")).toBe(3);
  });

  it("detailed returns 1 for static exercises", () => {
    expect(resolvePanelCount("Wall sit", "Knee", "detailed")).toBe(1);
  });

  it("standard returns 1 for wall sit", () => {
    expect(resolvePanelCount("Wall sit", "Knee", "standard")).toBe(1);
  });

  it("standard returns 2 for squat", () => {
    expect(resolvePanelCount("Squat", "Knee", "standard")).toBe(2);
  });
});

describe("buildExerciseImagePrompt", () => {
  it("excludes legacy handout text requirements", () => {
    const prompt = buildExerciseImagePrompt({ ...baseInput, sketchDetail: "standard" });
    expect(prompt).not.toMatch(/COACHING BOX text/i);
    expect(prompt).not.toMatch(/On-page bullet points to render/i);
    expect(prompt).not.toMatch(/TARGET AREA line/i);
    expect(prompt).not.toMatch(/instruction sheet/i);
    expect(prompt).not.toMatch(/TITLE on page/i);
  });

  it("includes movement demonstration language", () => {
    const prompt = buildExerciseImagePrompt({ ...baseInput, sketchDetail: "standard" });
    expect(prompt).toMatch(/movement demonstration/i);
    expect(prompt).toMatch(/instructions are provided separately/i);
  });

  it("simple uses single panel without START/FINISH", () => {
    const prompt = buildExerciseImagePrompt({
      ...baseInput,
      exerciseName: "Squat",
      sketchDetail: "simple",
    });
    expect(prompt).toMatch(/Single panel/i);
    expect(prompt).not.toMatch(/Two panels side by side/i);
    expect(prompt).toMatch(/one stick figure/i);
  });

  it("standard squat uses two panels", () => {
    const prompt = buildExerciseImagePrompt({
      ...baseInput,
      exerciseName: "Squat",
      sketchDetail: "standard",
    });
    expect(prompt).toMatch(/Two panels side by side/i);
    expect(prompt).toMatch(/START/i);
    expect(prompt).toMatch(/FINISH/i);
  });

  it("wall sit standard uses single panel", () => {
    const prompt = buildExerciseImagePrompt({
      ...baseInput,
      exerciseName: "Wall sit",
      sketchDetail: "standard",
    });
    expect(prompt).toMatch(/Single panel/i);
    expect(prompt).not.toMatch(/Two panels side by side/i);
  });

  it("detailed walk out uses three panels", () => {
    const prompt = buildExerciseImagePrompt({
      ...baseInput,
      exerciseName: "Pallof walk out",
      bodyArea: "Spine",
      equipment: "Resistance band",
      sketchDetail: "detailed",
    });
    expect(prompt).toMatch(/Three panels/i);
    expect(prompt).toMatch(/MID/i);
  });
});
