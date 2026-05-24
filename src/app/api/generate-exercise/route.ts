import { NextResponse } from "next/server";
import {
  buildExerciseImagePrompt,
  buildSuggestedInstructions,
  buildConservativeClause,
  buildTextDetailClause,
} from "@/lib/prompts";
import { findExerciseTemplate } from "@/lib/exerciseTemplates";
import { moderateExerciseRequest } from "@/lib/moderation";
import { normalizeExerciseName } from "@/lib/exerciseMatching";
import {
  requireVerifiedUid,
  requireEmailVerified,
  verifyAppCheckFromRequest,
} from "@/lib/apiAuth";
import { getRequestIp, checkAndIncrementIpHourlyLimit } from "@/lib/rateLimitIp";
import {
  adminIncrementMonthlyGenerationCount,
  adminIncrementBlockedCount,
  adminLogGenerationAttempt,
} from "@/lib/firebase-admin";
import { getEffectiveGenerationAllowance } from "@/lib/effectiveLimits";
import { isUnlimited } from "@/lib/tiers";
import type { BodyArea, Equipment, SketchStyle } from "@/types/exercise";
import type { SketchDetail, TextDetail } from "@/types/user";
import { isDeveloperMode } from "@/lib/developerMode";

/**
 * POST /api/generate-exercise
 *
 * Body: { exerciseName, bodyArea, equipment, style, idToken, notes?, ... }
 * Returns: { imageBase64, prompt, suggestedInstructions }
 *
 * Server-side pipeline:
 *  1. Moderate request (rules-based, no OpenAI)
 *  2. Verify Firebase ID token (required), check monthly rate limit per tier
 *  3. Call OpenAI image generation
 *  4. Increment monthly usage counter
 *
 * Uses OPENAI_API_KEY (server only — never NEXT_PUBLIC_).
 * Optional: OPENAI_ORG_ID, OPENAI_IMAGE_MODEL.
 * Hard safety switch: set OPENAI_IMAGE_GENERATION_ENABLED=true to allow calls.
 */

/** Allow long OpenAI image generation calls in production/serverless. */
export const maxDuration = 120;

const DEFAULT_IMAGE_MODELS = [
  "gpt-image-2",
  "gpt-image-1.5",
  "gpt-image-1",
  "gpt-image-1-mini",
] as const;

const SUGGESTED_INSTRUCTIONS: Record<BodyArea, string[]> = {
  Shoulder: [
    "Stand or sit tall with good posture throughout.",
    "Keep your shoulder blade gently pulled back and down.",
    "Move slowly and with control — avoid shrugging.",
    "Stop if you feel sharp pain.",
  ],
  Elbow: [
    "Keep your upper arm still against your side.",
    "Move through a comfortable range only.",
    "Perform slowly — 3 seconds up, 3 seconds down.",
    "Stop if you feel sharp pain.",
  ],
  "Wrist/Hand": [
    "Keep your forearm supported on a table or your knee.",
    "Move only the wrist or fingers as instructed.",
    "Perform slowly and with control.",
    "Stop if you feel sharp pain.",
  ],
  Hip: [
    "Maintain a neutral spine throughout — do not arch or flatten your back.",
    "Keep your core gently engaged.",
    "Perform slowly and with control.",
    "Stop if you feel sharp pain.",
  ],
  Knee: [
    "Align your knee over your second toe when bending.",
    "Keep your core gently engaged throughout.",
    "Perform slowly — 3 seconds down, 3 seconds up.",
    "Stop if you feel sharp pain.",
  ],
  "Ankle/Foot": [
    "Hold a wall or chair for balance if needed.",
    "Move through a full, comfortable range.",
    "Perform slowly and with control.",
    "Stop if you feel sharp pain.",
  ],
  Spine: [
    "Maintain a neutral spine — avoid excessive arching or rounding.",
    "Keep your core gently engaged.",
    "Move slowly and breathe throughout.",
    "Stop if you feel sharp pain or pins and needles.",
  ],
  General: [
    "Perform in a controlled manner throughout.",
    "Breathe steadily — exhale on the effort.",
    "Stop if you feel sharp or unusual pain.",
    "Consult your physiotherapist if unsure.",
  ],
};

function openAiHeaders(apiKey: string): HeadersInit {
  const h: Record<string, string> = {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
  };
  const org = process.env.OPENAI_ORG_ID?.trim();
  if (org) h["OpenAI-Organization"] = org;
  return h;
}

function parseOpenAIMessage(raw: string): string {
  try {
    const j = JSON.parse(raw) as { error?: { message?: string } };
    if (j?.error?.message) return j.error.message;
  } catch {
    /* keep raw */
  }
  return raw.slice(0, 1200);
}

function modelOrder(): string[] {
  const preferred = process.env.OPENAI_IMAGE_MODEL?.trim();
  if (!preferred) return [...DEFAULT_IMAGE_MODELS];
  const rest = DEFAULT_IMAGE_MODELS.filter((m) => m !== preferred);
  return [preferred, ...rest];
}

async function parseOpenAIImageResponse(res: Response): Promise<{
  data?: { b64_json?: string; url?: string }[];
} | null> {
  const text = await res.text();
  if (!text.trim()) return null;
  try {
    return JSON.parse(text) as { data?: { b64_json?: string; url?: string }[] };
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  try {
    return await handleGenerateExercise(req);
  } catch (e) {
    console.error("[generate-exercise] unhandled error:", e);
    return NextResponse.json(
      {
        error: "Image generation failed unexpectedly.",
        detail: e instanceof Error ? e.message : "Unknown server error",
        code: "server_error",
      },
      { status: 500 },
    );
  }
}

async function handleGenerateExercise(req: Request) {
  const generationEnabled =
    process.env.OPENAI_IMAGE_GENERATION_ENABLED?.trim().toLowerCase() === "true";
  if (!generationEnabled) {
    return NextResponse.json(
      {
        error:
          "OpenAI image generation is disabled. Set OPENAI_IMAGE_GENERATION_ENABLED=true on the server to enable it.",
        source: "movesketch",
        code: "generation_disabled",
      },
      { status: 503 },
    );
  }

  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      {
        error: "OPENAI_API_KEY is not set. Add it to your server environment.",
        source: "movesketch",
      },
      { status: 503 },
    );
  }

  let body: {
    exerciseName?: string;
    notes?: string;
    bodyArea?: BodyArea;
    equipment?: Equipment;
    style?: SketchStyle;
    idToken?: string;
    appCheckToken?: string;
    aiOptions?: {
      instructions?: boolean;
      keyPoints?: boolean;
      progressions?: boolean;
      dosage?: boolean;
    };
    sketchDetail?: SketchDetail;
    textDetail?: TextDetail;
    conservativeMode?: boolean;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const exerciseName = body.exerciseName?.trim();
  const bodyArea = body.bodyArea ?? "General";
  const equipment = body.equipment ?? "None";
  const style = body.style ?? "Nostalgic sketch";

  if (!exerciseName) {
    return NextResponse.json(
      { error: "exerciseName is required." },
      { status: 400 },
    );
  }

  const appCheckBlock = await verifyAppCheckFromRequest(req, body.appCheckToken);
  if (appCheckBlock) return appCheckBlock;

  const auth = await requireVerifiedUid(body.idToken);
  if (auth instanceof NextResponse) return auth;
  const uid = auth.uid;

  const emailBlock = requireEmailVerified(auth.decoded);
  if (emailBlock) return emailBlock;

  const ipLimitEnabled =
    process.env.GENERATE_IP_RATE_LIMIT_ENABLED?.trim().toLowerCase() === "true";
  const maxPerHour = parseInt(process.env.GENERATE_IP_MAX_PER_HOUR ?? "40", 10) || 40;
  const clientIp = getRequestIp(req);
  let ipHash: string | undefined;
  if (ipLimitEnabled) {
    const ipResult = await checkAndIncrementIpHourlyLimit(clientIp, maxPerHour);
    ipHash = ipResult.ipHash ?? undefined;
    if (!ipResult.allowed) {
      return NextResponse.json(
        {
          error: `Too many generation requests from this network. Try again in about an hour.`,
          code: "ip_rate_limit_exceeded",
          maxPerHour: ipResult.max,
        },
        { status: 429 },
      );
    }
  } else if (clientIp) {
    const { hashIp } = await import("@/lib/rateLimitIp");
    ipHash = hashIp(clientIp);
  }

  // ── 1. Moderation ─────────────────────────────────────────────────────────

  const moderation = moderateExerciseRequest({
    exerciseName,
    notes: body.notes?.trim() || undefined,
  });

  if (!moderation.allowed) {
    await Promise.allSettled([
      adminLogGenerationAttempt(uid, {
        exerciseName,
        normalizedName: normalizeExerciseName(exerciseName),
        allowed: false,
        blockedReason: moderation.reason,
        severity: moderation.severity,
        ipHash,
      }),
      adminIncrementBlockedCount(uid),
    ]);
    return NextResponse.json(
      {
        error: moderation.reason ?? "Request blocked by moderation.",
        code: "moderation_blocked",
        severity: moderation.severity,
      },
      { status: 422 },
    );
  }

  // ── 2. Monthly rate limiting (tier-aware) ────────────────────────────────

  if (!isDeveloperMode()) {
    const allowance = await getEffectiveGenerationAllowance(uid);
    if (
      !allowance.allowed &&
      !isUnlimited(allowance.effectiveGenerationLimit)
    ) {
      return NextResponse.json(
        {
          error: `Monthly generation limit of ${allowance.effectiveGenerationLimit} reached for your ${allowance.tier} plan. Paid plans are coming soon.`,
          code: "rate_limit_exceeded",
          tier: allowance.tier,
          monthlyCount: allowance.monthlyCount,
          monthlyLimit: allowance.effectiveGenerationLimit,
        },
        { status: 429 },
      );
    }
  }

  // ── 3. Log allowed attempt ────────────────────────────────────────────────

  await adminLogGenerationAttempt(uid, {
    exerciseName,
    normalizedName: normalizeExerciseName(exerciseName),
    allowed: true,
    severity: moderation.severity,
    ipHash,
  }).catch(() => {/* non-critical */});

  // ── 4. Build prompt and call OpenAI ──────────────────────────────────────

  const prompt = buildExerciseImagePrompt({
    exerciseName,
    bodyArea,
    equipment,
    style,
    sketchDetail: body.sketchDetail,
  });

  if (process.env.NODE_ENV === "development") {
    console.info("[generate-exercise] prompt:", prompt.slice(0, 200));
  }

  async function callGenerations(model: string) {
    return fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: openAiHeaders(apiKey!),
      // Landscape sheet fits program PDF width; higher res than 1024² for print.
      body: JSON.stringify({ model, prompt, size: "1792x1024" }),
    });
  }

  const models = modelOrder();
  const lastErrors: string[] = [];
  let upstream: Response | undefined;
  let usedModel: string | undefined;

  for (const model of models) {
    upstream = await callGenerations(model);
    if (upstream.ok) {
      usedModel = model;
      break;
    }
    const txt = await upstream.text();
    lastErrors.push(`${model}: ${parseOpenAIMessage(txt)}`);
    if (process.env.NODE_ENV === "development") {
      console.error(`[generate-exercise] model ${model} failed:`, upstream.status, txt.slice(0, 400));
    }
    if (upstream.status === 401 || upstream.status === 429) break;
  }

  if (!upstream || !upstream.ok) {
    return NextResponse.json(
      {
        error: "OpenAI image request failed.",
        detail: lastErrors.join("\n\n"),
        source: "openai",
        modelsTried: models,
      },
      { status: upstream?.status ?? 502 },
    );
  }

  const json = await parseOpenAIImageResponse(upstream);
  if (!json) {
    return NextResponse.json(
      {
        error: "OpenAI returned an empty or invalid response.",
        detail: lastErrors.join("\n\n") || "No model errors recorded.",
        source: "openai",
      },
      { status: 502 },
    );
  }
  const first = json.data?.[0];
  let b64 = first?.b64_json;

  if (!b64 && first?.url) {
    try {
      const imgRes = await fetch(first.url);
      if (!imgRes.ok) {
        return NextResponse.json(
          { error: "Could not fetch generated image.", detail: `HTTP ${imgRes.status}` },
          { status: 502 },
        );
      }
      const buf = Buffer.from(await imgRes.arrayBuffer());
      b64 = buf.toString("base64");
    } catch (e) {
      return NextResponse.json(
        { error: "Failed to fetch generated image.", detail: e instanceof Error ? e.message : "unknown" },
        { status: 502 },
      );
    }
  }

  if (!b64) {
    return NextResponse.json(
      { error: "OpenAI returned no image data." },
      { status: 502 },
    );
  }

  // ── 5. Increment monthly usage counter ───────────────────────────────────

  await adminIncrementMonthlyGenerationCount(uid).catch(() => {/* non-critical */});

  const aiOpts = body.aiOptions ?? {};
  const includeInstructions = aiOpts.instructions !== false;
  const includeKeyPoints = aiOpts.keyPoints !== false;
  // textDetail:detailed auto-enables progressions unless explicitly disabled
  const includeProgressions =
    aiOpts.progressions === true || (body.textDetail === "detailed" && aiOpts.progressions !== false);
  const includeDosage = aiOpts.dosage !== false;

  let baseInstructions = includeInstructions
    ? buildSuggestedInstructions(exerciseName, bodyArea, SUGGESTED_INSTRUCTIONS)
    : [];

  // Append text-detail and conservative-mode guidance as a trailing note.
  const textClause = buildTextDetailClause(body.textDetail);
  const conservativeClause = body.conservativeMode ? buildConservativeClause() : "";
  const trailingNote = [textClause, conservativeClause].filter(Boolean).join(" ");
  if (trailingNote && baseInstructions.length > 0) {
    baseInstructions = [...baseInstructions, trailingNote];
  }

  const template = findExerciseTemplate(exerciseName);

  return NextResponse.json({
    imageBase64: b64,
    prompt,
    suggestedInstructions: baseInstructions,
    suggestedKeyPoints: includeKeyPoints ? template?.keyPoints : undefined,
    suggestedSets: includeDosage ? template?.sets : undefined,
    suggestedReps: includeDosage ? template?.reps : undefined,
    suggestedFrequency: includeDosage ? template?.frequency : undefined,
    suggestedProgressions: includeProgressions ? template?.progressions : undefined,
    suggestedRegressions: includeProgressions ? template?.regressions : undefined,
    model: usedModel,
  });
}
