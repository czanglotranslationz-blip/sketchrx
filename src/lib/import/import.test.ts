import { describe, it, expect } from "vitest";
import { slugifyExerciseName } from "./slugifyExerciseName";
import { normalizeHeader, parseExerciseCsv } from "./parseExerciseCsv";
import { mapImportRow } from "./mapImportRow";
import { validateExerciseImport } from "./validateExerciseImport";

// ─── slugifyExerciseName ──────────────────────────────────────────────────────

describe("slugifyExerciseName", () => {
  it("lowercases and hyphenates", () => {
    expect(slugifyExerciseName("Single Leg Calf Raise")).toBe("single-leg-calf-raise");
  });

  it("removes punctuation", () => {
    expect(slugifyExerciseName("Single Leg Calf Raise!")).toBe("single-leg-calf-raise");
  });

  it("collapses repeated hyphens", () => {
    expect(slugifyExerciseName("Hip  Flexor  Stretch")).toBe("hip-flexor-stretch");
  });

  it("trims leading/trailing hyphens", () => {
    expect(slugifyExerciseName("  -Glute Bridge-  ")).toBe("glute-bridge");
  });

  it("handles apostrophes and slashes", () => {
    expect(slugifyExerciseName("Bird/Dog Exercise")).toBe("birddog-exercise");
  });
});

// ─── normalizeHeader ──────────────────────────────────────────────────────────

describe("normalizeHeader", () => {
  it("passes camelCase through unchanged", () => {
    expect(normalizeHeader("exerciseName")).toBe("exerciseName");
  });

  it("converts snake_case", () => {
    expect(normalizeHeader("exercise_name")).toBe("exerciseName");
  });

  it("converts title case", () => {
    expect(normalizeHeader("Exercise Name")).toBe("exerciseName");
  });

  it("converts body_region", () => {
    expect(normalizeHeader("body_region")).toBe("bodyRegion");
  });

  it("converts Body Region", () => {
    expect(normalizeHeader("Body Region")).toBe("bodyRegion");
  });

  it("converts image_file_name", () => {
    expect(normalizeHeader("image_file_name")).toBe("imageFileName");
  });

  it("converts key_points", () => {
    expect(normalizeHeader("key_points")).toBe("keyPoints");
  });
});

// ─── parseExerciseCsv ────────────────────────────────────────────────────────

describe("parseExerciseCsv", () => {
  const MINIMAL_CSV = `exerciseName,category,bodyRegion,equipment,sets,reps,time,frequency,instructions,keyPoints,contraindications,imageFileName,tags
Single Leg Calf Raise,Strength,Ankle,None,3,12,,Daily,Stand tall and rise onto toes,Move slowly,Avoid if pain,single-leg-calf-raise.png,"calf,ankle"`;

  it("parses a minimal valid CSV", () => {
    const { rows, parseErrors, missingRequired } = parseExerciseCsv(MINIMAL_CSV);
    expect(parseErrors).toHaveLength(0);
    expect(missingRequired).toHaveLength(0);
    expect(rows).toHaveLength(1);
    expect(rows[0].exerciseName).toBe("Single Leg Calf Raise");
    expect(rows[0].slug).toBe("single-leg-calf-raise");
    expect(rows[0].tags).toEqual(["calf", "ankle"]);
  });

  it("handles quoted commas in instructions", () => {
    const csv = `exerciseName,category,bodyRegion,instructions,imageFileName
Hip Flexor,Stretch,Hip,"Kneel on one knee, tuck pelvis",hip-flexor.png`;
    const { rows } = parseExerciseCsv(csv);
    expect(rows[0].instructions[0]).toBe("Kneel on one knee, tuck pelvis");
  });

  it("normalises snake_case headers", () => {
    const csv = `exercise_name,category,body_region,instructions,image_file_name
Squat,Strength,Knee,Stand and lower,squat.png`;
    const { rows, missingRequired } = parseExerciseCsv(csv);
    expect(missingRequired).toHaveLength(0);
    expect(rows[0].exerciseName).toBe("Squat");
  });

  it("detects missing required columns", () => {
    const csv = `exerciseName,category\nSquat,Strength`;
    const { missingRequired } = parseExerciseCsv(csv);
    expect(missingRequired).toContain("bodyRegion");
    expect(missingRequired).toContain("instructions");
    expect(missingRequired).toContain("imageFileName");
  });

  it("skips entirely empty rows", () => {
    const csv = `exerciseName,category,bodyRegion,instructions,imageFileName\n,,,\nSquat,Strength,Knee,Stand,squat.png`;
    const { rows } = parseExerciseCsv(csv);
    expect(rows).toHaveLength(1);
  });
});

// ─── mapImportRow — body region mapping ──────────────────────────────────────

describe("mapImportRow body area aliases", () => {
  function makeRow(bodyRegion: string) {
    return mapImportRow(
      { exerciseName: "Test", category: "x", bodyRegion, instructions: "Do it", imageFileName: "test.png" },
      1,
    );
  }

  it("maps Ankle → Ankle/Foot", () => {
    expect(makeRow("Ankle").bodyArea).toBe("Ankle/Foot");
  });

  it("maps Wrist → Wrist/Hand", () => {
    expect(makeRow("Wrist").bodyArea).toBe("Wrist/Hand");
  });

  it("maps Back → Spine", () => {
    expect(makeRow("Back").bodyArea).toBe("Spine");
  });

  it("maps exact enum value", () => {
    expect(makeRow("Shoulder").bodyArea).toBe("Shoulder");
  });

  it("returns null for unknown region", () => {
    expect(makeRow("XYZ Body").bodyArea).toBeNull();
  });
});

// ─── validateExerciseImport — duplicate slug detection ───────────────────────

describe("validateExerciseImport duplicates", () => {
  function makeImageMap(...names: string[]): Map<string, File> {
    const m = new Map<string, File>();
    for (const n of names) m.set(n.toLowerCase(), new File([], n));
    return m;
  }

  it("flags duplicate slugs within CSV as blocking", () => {
    const csv = `exerciseName,category,bodyRegion,instructions,imageFileName
Single Leg Calf Raise,Strength,Ankle,Stand tall,single-leg-calf-raise.png
single leg calf raise,Strength,Ankle,Stand tall,single-leg-calf-raise.png`;
    const { rows } = parseExerciseCsv(csv);
    const imageMap = makeImageMap("single-leg-calf-raise.png");
    const validated = validateExerciseImport(rows, imageMap);
    const dupRows = validated.filter((r) => r.status === "duplicate_name");
    expect(dupRows.length).toBe(2);
    expect(dupRows.every((r) => r.isBlocking)).toBe(true);
  });

  it("marks already-existing slugs as already_exists (non-blocking)", () => {
    const csv = `exerciseName,category,bodyRegion,instructions,imageFileName
Squat,Strength,Knee,Stand and lower,squat.png`;
    const { rows } = parseExerciseCsv(csv);
    const imageMap = makeImageMap("squat.png");
    const validated = validateExerciseImport(rows, imageMap, new Set(["squat"]));
    expect(validated[0].status).toBe("already_exists");
    expect(validated[0].isBlocking).toBe(false);
  });

  it("flags unsupported image format as blocking", () => {
    const csv = `exerciseName,category,bodyRegion,instructions,imageFileName
Squat,Strength,Knee,Stand,squat.gif`;
    const { rows } = parseExerciseCsv(csv);
    const imageMap = makeImageMap("squat.gif");
    const validated = validateExerciseImport(rows, imageMap);
    expect(validated[0].status).toBe("invalid_image_format");
    expect(validated[0].isBlocking).toBe(true);
  });
});
