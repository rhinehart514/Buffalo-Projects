import { NextResponse } from "next/server";

import { enforce, ipIdentifier } from "@/lib/rateLimit";
import { validateSynthesisItems } from "@/lib/synthesisInput";
import { GeminiError } from "@/services/geminiClient";
import { frameProject, isGeminiConfigured } from "@/services/synthesisService";
import type {
  RawItem,
  SynthesisFraming,
  SynthesisProject,
} from "@/types/synthesis";
import { logger } from "@/utils/logger";

/**
 * POST /api/artifacts/synthesis/framing
 * Body: { project: SynthesisProject, items: RawItem[] }
 * Returns a SynthesisFraming for one project (2-3 build/impact/growth angles).
 *
 * Computed LAZILY — only for foregrounded projects, after the main synthesis
 * (so we spend the cheap Gemini call only where the builder is curating).
 * Public sibling of /api/artifacts/synthesis (runs before the account exists).
 */

const MAX_ITEMS = 40;

function validateBody(
  body: unknown,
):
  | { ok: true; project: SynthesisProject; items: RawItem[] }
  | { ok: false; error: string } {
  const obj = (body ?? {}) as Record<string, unknown>;

  const project = obj["project"] as Record<string, unknown> | undefined;
  if (!project || typeof project["id"] !== "string" || !project["id"]) {
    return { ok: false, error: "Missing required field: project (with id)" };
  }
  if (typeof project["title"] !== "string" || !project["title"]) {
    return { ok: false, error: "project.title is required" };
  }
  if (!Array.isArray(project["sourceItemIds"])) {
    return { ok: false, error: "project.sourceItemIds (array) is required" };
  }

  const rawItems = obj["items"];
  if (!Array.isArray(rawItems)) {
    return { ok: false, error: "Missing required field: items (array)" };
  }
  if (rawItems.length > MAX_ITEMS) {
    return { ok: false, error: `Too many items (max ${MAX_ITEMS})` };
  }
  const validatedItems = validateSynthesisItems(rawItems);
  if (!validatedItems.ok) {
    return validatedItems;
  }

  return {
    ok: true,
    project: project as unknown as SynthesisProject,
    items: validatedItems.items,
  };
}

export async function POST(request: Request) {
  if (!isGeminiConfigured()) {
    return NextResponse.json(
      {
        error: "Framing is not available right now.",
        code: "FRAMING_UNAVAILABLE",
      },
      { status: 503 },
    );
  }

  const limited = await enforce("api.extract-public", ipIdentifier(request));
  if (limited) {
    return limited;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const validated = validateBody(body);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }

  try {
    const framing: SynthesisFraming = await frameProject(
      validated.project,
      validated.items,
    );
    return NextResponse.json(framing);
  } catch (err) {
    logger.error("Framing failed:", err);
    if (err instanceof GeminiError && err.status === 429) {
      return NextResponse.json(
        { error: "Try again in a few seconds.", code: "RATE_LIMITED" },
        { status: 429, headers: { "Retry-After": "10" } },
      );
    }
    return NextResponse.json(
      {
        error: "Couldn't write framings. Continue and write your own.",
        code: "FRAMING_FAILED",
      },
      { status: 502 },
    );
  }
}
