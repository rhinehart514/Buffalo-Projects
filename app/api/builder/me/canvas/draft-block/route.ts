import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { draftCanvasBlock } from "@/services/agents/coach";
import { logger } from "@/utils/logger";

const BLOCK_KEYS = [
  "whoIServe",
  "whatIShip",
  "howIMeasure",
  "whoVerifies",
  "whatsNext",
] as const;

type BlockKey = (typeof BLOCK_KEYS)[number];

export async function POST(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as { blockKey?: string };
  if (!body.blockKey || !BLOCK_KEYS.includes(body.blockKey as BlockKey)) {
    return NextResponse.json(
      { error: "blockKey must be one of: " + BLOCK_KEYS.join(", ") },
      { status: 400 },
    );
  }

  try {
    const result = await draftCanvasBlock(decoded.uid, {
      blockKey: body.blockKey as BlockKey,
    });

    return NextResponse.json({
      ok: true,
      data: {
        actionId: result.actionId,
        draft: result.output.draft,
        citations: result.output.citations,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";

    // Handle known error codes
    if (message.startsWith("RATE_LIMITED:")) {
      return NextResponse.json(
        {
          error: "Rate limited",
          waitSeconds: parseInt(message.split(" ")[2] || "60"),
        },
        { status: 429 },
      );
    }
    if (message === "COACH_DISABLED") {
      return NextResponse.json(
        { error: "Coach agent is disabled for this builder" },
        { status: 403 },
      );
    }
    if (message === "BUILDER_NOT_FOUND") {
      return NextResponse.json({ error: "Builder not found" }, { status: 404 });
    }

    logger.error("draft-block.error", {
      builderId: decoded.uid,
      error: message,
    });
    return NextResponse.json(
      { error: "Failed to generate draft" },
      { status: 500 },
    );
  }
}
