import { NextResponse } from "next/server";

import { enforce, ipIdentifier } from "@/lib/rateLimit";
import { GeminiError } from "@/services/geminiClient";
import {
  clusterProjects,
  isGeminiConfigured,
  isIdentityConfigured,
  synthesizeIdentity,
} from "@/services/synthesisService";
import type { RawItem, SynthesisResult } from "@/types/synthesis";
import { logger } from "@/utils/logger";

/**
 * POST /api/artifacts/synthesis
 * Body: { items: RawItem[], stageSlider?: number, intent?: string }
 * Returns a SynthesisResult: clustered projects (with per-project provenance)
 * + the identity through-line. Framings are computed lazily by the sibling
 * route POST /api/artifacts/synthesis/framing.
 *
 * Public (the synthesis session runs DURING the join dump, BEFORE the account
 * exists — so it sits at /api/artifacts/* alongside extract, NOT under the
 * owner-authed /api/builder/* namespace). Rate-limited per IP; it calls paid
 * LLMs (Gemini-flash cluster + strong Claude through-line).
 */

const MAX_ITEMS = 40;

interface SynthesisBody {
  items: RawItem[];
  stageSlider?: number;
  intent?: string;
}

function validateBody(
  body: unknown,
): { ok: true; value: SynthesisBody } | { ok: false; error: string } {
  const obj = (body ?? {}) as Record<string, unknown>;

  const rawItems = obj["items"];
  if (!Array.isArray(rawItems)) {
    return { ok: false, error: "Missing required field: items (array)" };
  }
  if (rawItems.length === 0) {
    return { ok: false, error: "items is empty — nothing to synthesize" };
  }
  if (rawItems.length > MAX_ITEMS) {
    return { ok: false, error: `Too many items (max ${MAX_ITEMS})` };
  }

  const items: RawItem[] = [];
  for (const raw of rawItems) {
    const it = (raw ?? {}) as Record<string, unknown>;
    const id = typeof it["id"] === "string" ? it["id"] : "";
    const title = typeof it["title"] === "string" ? it["title"] : "";
    const type = typeof it["type"] === "string" ? it["type"] : "";
    if (!id || !title || !type) {
      return {
        ok: false,
        error: "Each item needs a string id, title, and type",
      };
    }
    items.push(raw as RawItem);
  }

  const stageSlider =
    typeof obj["stageSlider"] === "number" ? obj["stageSlider"] : undefined;
  const intent =
    typeof obj["intent"] === "string" ? obj["intent"].slice(0, 280) : undefined;

  return {
    ok: true,
    value: {
      items,
      ...(stageSlider !== undefined ? { stageSlider } : {}),
      ...(intent ? { intent } : {}),
    },
  };
}

export async function POST(request: Request) {
  // Both passes are required for a real result — degrade gracefully (not a 500)
  // if either provider is unconfigured, mirroring /api/artifacts/extract.
  if (!isGeminiConfigured() || !isIdentityConfigured()) {
    return NextResponse.json(
      {
        error:
          "Synthesis is not available right now. Paste a link or describe your work instead.",
        code: "SYNTHESIS_UNAVAILABLE",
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

  const { items, stageSlider, intent } = validated.value;

  try {
    // Cluster first (cheap Gemini), then the identity read (strong Claude) over
    // the clustered projects — the through-line reasons across projects.
    const { projects, unmergedItemIds } = await clusterProjects(items);
    const identity = await synthesizeIdentity(items, projects, {
      ...(stageSlider !== undefined ? { stageSlider } : {}),
      ...(intent ? { intent } : {}),
    });

    const result: SynthesisResult = {
      projects,
      unmergedItemIds,
      identity,
    };
    return NextResponse.json(result);
  } catch (err) {
    logger.error("Synthesis failed:", err);
    if (err instanceof GeminiError && err.status === 429) {
      return NextResponse.json(
        {
          error:
            "Reading a lot of work right now. Wait a few seconds and try again.",
          code: "RATE_LIMITED",
        },
        { status: 429, headers: { "Retry-After": "10" } },
      );
    }
    return NextResponse.json(
      {
        error:
          "Couldn't synthesize that. Try again, or continue and edit by hand.",
        code: "SYNTHESIS_FAILED",
      },
      { status: 502 },
    );
  }
}
