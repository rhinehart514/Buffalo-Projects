// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// POST /api/builder/me/coach/generate
// Trigger coach draft generation. Supports all draft types.
// Per spec §7.3: rate-limited, validates coach.enabled preference.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import {
  draftCanvasBlock,
  draftDemoScript,
  draftPitch,
  draftWeeklySummary,
} from "@/services/agents/coach";
import { logger } from "@/utils/logger";

interface GenerateRequest {
  type: "weekly-summary" | "pitch" | "demo-script" | "canvas-block";
  // Type-specific options
  weekOf?: string; // weekly-summary
  format?: "paragraph" | "bullet" | "slide"; // pitch
  target?: string; // pitch
  minutes?: 3 | 5; // demo-script
  blockKey?:
    | "whoIServe"
    | "whatIShip"
    | "howIMeasure"
    | "whoVerifies"
    | "whatsNext"; // canvas-block
}

export async function POST(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: GenerateRequest;
  try {
    body = (await request.json()) as GenerateRequest;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (!body.type) {
    return NextResponse.json(
      { error: "Missing required field: type" },
      { status: 400 },
    );
  }

  try {
    switch (body.type) {
      case "weekly-summary": {
        const result = await draftWeeklySummary(decoded.uid, {
          weekOf: body.weekOf,
        });
        return NextResponse.json(result);
      }

      case "pitch": {
        if (!body.format) {
          return NextResponse.json(
            { error: "Missing required field: format" },
            { status: 400 },
          );
        }
        const result = await draftPitch(decoded.uid, {
          format: body.format,
          target: body.target,
        });
        return NextResponse.json(result);
      }

      case "demo-script": {
        if (!body.minutes || (body.minutes !== 3 && body.minutes !== 5)) {
          return NextResponse.json(
            { error: "Missing or invalid field: minutes (must be 3 or 5)" },
            { status: 400 },
          );
        }
        const result = await draftDemoScript(decoded.uid, {
          minutes: body.minutes,
        });
        return NextResponse.json(result);
      }

      case "canvas-block": {
        if (!body.blockKey) {
          return NextResponse.json(
            { error: "Missing required field: blockKey" },
            { status: 400 },
          );
        }
        const validKeys = [
          "whoIServe",
          "whatIShip",
          "howIMeasure",
          "whoVerifies",
          "whatsNext",
        ];
        if (!validKeys.includes(body.blockKey)) {
          return NextResponse.json(
            {
              error: `Invalid blockKey. Must be one of: ${validKeys.join(", ")}`,
            },
            { status: 400 },
          );
        }
        const result = await draftCanvasBlock(decoded.uid, {
          blockKey: body.blockKey,
        });
        return NextResponse.json(result);
      }

      default: {
        const invalidType: string = body.type;
        return NextResponse.json(
          {
            error: `Invalid type: ${invalidType}. Must be one of: weekly-summary, pitch, demo-script, canvas-block`,
          },
          { status: 400 },
        );
      }
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    logger.error("coach.generate.error", {
      uid: decoded.uid,
      type: body.type,
      error: message,
    });

    // Map known errors to HTTP status codes
    if (message.startsWith("RATE_LIMITED")) {
      const waitMatch = message.match(/wait (\d+)s/);
      const headers: HeadersInit = {};
      if (waitMatch) {
        headers["Retry-After"] = waitMatch[1]!;
      }
      return NextResponse.json({ error: message }, { status: 429, headers });
    }

    if (message === "COACH_DISABLED") {
      return NextResponse.json(
        { error: "Coach is disabled for this account" },
        { status: 403 },
      );
    }

    if (message === "BUILDER_NOT_FOUND") {
      return NextResponse.json({ error: "Builder not found" }, { status: 404 });
    }

    if (message.startsWith("NO_EVIDENCE")) {
      return NextResponse.json(
        { error: "Connect an evidence source first to use the coach" },
        { status: 400 },
      );
    }

    if (message.startsWith("PARSE_FAILED") || message === "GENERATION_FAILED") {
      return NextResponse.json(
        { error: "Failed to generate draft. Please try again." },
        { status: 500 },
      );
    }

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
