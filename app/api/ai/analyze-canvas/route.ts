/**
 * Canvas Intelligence Analysis API
 *
 * POST /api/ai/analyze-canvas
 *
 * Runs AI-powered analysis on a Business Model Canvas.
 * Returns coherence, depth, evolution, and flag analysis.
 *
 * Part of the Educator Platform (Jan 2026 Pivot).
 */

import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { canvasIntelligenceService } from "@/services/canvasIntelligenceService";
import { logger } from "@/utils/logger";

interface AnalyzeCanvasRequest {
  workspaceCode: string;
  includeEvolution?: boolean;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as AnalyzeCanvasRequest;
    const { workspaceCode, includeEvolution = true } = body;

    if (!workspaceCode) {
      return NextResponse.json(
        { error: "workspaceCode is required" },
        { status: 400 },
      );
    }

    logger.info("Starting canvas analysis", {
      workspaceCode,
      includeEvolution,
    });

    const result = await canvasIntelligenceService.analyzeCanvas(
      workspaceCode,
      includeEvolution,
    );

    return NextResponse.json({
      success: true,
      analysis: result,
    });
  } catch (error) {
    logger.error("Canvas analysis failed", error);

    const message = error instanceof Error ? error.message : "Analysis failed";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/**
 * GET /api/ai/analyze-canvas?workspaceCode=xxx
 *
 * Get cached analysis if available, or run new analysis.
 */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const workspaceCode = searchParams.get("workspaceCode");

    if (!workspaceCode) {
      return NextResponse.json(
        { error: "workspaceCode is required" },
        { status: 400 },
      );
    }

    // For now, always run fresh analysis
    // TODO: Implement caching with invalidation on canvas edit
    const result = await canvasIntelligenceService.analyzeCanvas(
      workspaceCode,
      true,
    );

    return NextResponse.json({
      success: true,
      analysis: result,
      cached: false,
    });
  } catch (error) {
    logger.error("Canvas analysis fetch failed", error);

    const message =
      error instanceof Error ? error.message : "Failed to get analysis";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
