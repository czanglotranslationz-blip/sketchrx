import type { BodyArea, Equipment } from "@/types/exercise";
import { BODY_AREAS, EQUIPMENT_OPTIONS } from "@/types/exercise";
import type { ExerciseImportRow, RawImportRow } from "./types";

const BODY_AREA_ALIASES: Record<string, BodyArea> = {
  shoulder: "Shoulder",
  elbow: "Elbow",
  wrist: "Wrist/Hand",
  "wrist/hand": "Wrist/Hand",
  hand: "Wrist/Hand",
  hip: "Hip",
  knee: "Knee",
  ankle: "Ankle/Foot",
  "ankle/foot": "Ankle/Foot",
  foot: "Ankle/Foot",
  spine: "Spine",
  back: "Spine",
  neck: "Spine",
  general: "General",
  core: "General",
  full: "General",
  "full body": "General",
};

function mapBodyArea(raw: string): BodyArea | null {
  const lower = raw.toLowerCase().trim();
  if (BODY_AREA_ALIASES[lower]) return BODY_AREA_ALIASES[lower];
  const direct = BODY_AREAS.find((a) => a.toLowerCase() === lower);
  return direct ?? null;
}

function mapEquipment(raw: string): Equipment {
  if (!raw) return "None";
  const lower = raw.toLowerCase().trim();
  if (lower === "none" || lower === "") return "None";
  const direct = EQUIPMENT_OPTIONS.find((e) => e.toLowerCase() === lower);
  return direct ?? "None";
}

function splitLines(raw: string): string[] {
  if (!raw) return [];
  return raw
    .split(/\n|\\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function splitTags(raw: string): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function mapImportRow(raw: RawImportRow, rowNumber: number): ExerciseImportRow {
  const exerciseName = (raw.exerciseName ?? "").trim();
  const bodyRegion = (raw.bodyRegion ?? "").trim();

  return {
    rowNumber,
    exerciseName,
    category: (raw.category ?? "").trim(),
    bodyRegion,
    bodyArea: mapBodyArea(bodyRegion),
    equipment: mapEquipment(raw.equipment ?? ""),
    sets: (raw.sets ?? "").trim(),
    reps: (raw.reps ?? "").trim(),
    time: (raw.time ?? "").trim(),
    frequency: (raw.frequency ?? "").trim(),
    instructions: splitLines(raw.instructions ?? ""),
    keyPoints: splitLines(raw.keyPoints ?? ""),
    contraindications: (raw.contraindications ?? "").trim(),
    imageFileName: (raw.imageFileName ?? "").trim(),
    tags: splitTags(raw.tags ?? ""),
    slug: "",
  };
}
