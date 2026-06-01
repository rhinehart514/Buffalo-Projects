import { NextResponse } from "next/server";

import { verifyApiKey } from "@/lib/apiKeyAuth";
import { verifyAuth } from "@/lib/auth";
import { recordDiscoveryEvent } from "@/services/discoveryAnalyticsService";
import { getBuilder } from "@/services/domainService";
import {
  getWorkEntries,
  createManualWorkEntry,
} from "@/services/workEntryService";
import type { WorkEntrySource } from "@/types/domain";
import { logger } from "@/utils/logger";

/**
 * GET /api/builder/work-entries
 * Returns paginated work entries for the authenticated builder.
 */
export async function GET(request: Request) {
  const decoded = (await verifyAuth(request)) ?? (await verifyApiKey(request));
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const limit = Math.min(parseInt(url.searchParams.get("limit") ?? "50"), 100);
  const projectId = url.searchParams.get("projectId") ?? undefined;

  const entries = await getWorkEntries(decoded.uid, { limit, projectId });
  return NextResponse.json({ entries });
}

/**
 * POST /api/builder/work-entries
 * Create a manual work entry.
 */
export async function POST(request: Request) {
  // A Firebase session is the builder typing it themselves; an API key is an
  // integration (the MCP server / CLI) logging on the builder's behalf. The
  // auth path that succeeds decides the actor shown on the work log.
  const session = await verifyAuth(request);
  const decoded = session ?? (await verifyApiKey(request));
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as {
    title?: string;
    projectId?: string;
    annotation?: string;
    source?: string;
    visibility?: string;
    operationId?: string;
    sourceUrl?: string;
  };

  if (!body.title?.trim()) {
    return NextResponse.json({ error: "Title is required" }, { status: 400 });
  }

  // Integration writers may name themselves (mcp/cli/agent); anything else from
  // an API key defaults to "mcp". Session writes are always "manual".
  const INTEGRATION_SOURCES = ["mcp", "cli", "agent"] as const;
  const source: WorkEntrySource = session
    ? "manual"
    : (INTEGRATION_SOURCES as readonly string[]).includes(body.source ?? "")
      ? (body.source as WorkEntrySource)
      : "mcp";
  const sourceUrl = body.sourceUrl?.trim();
  if (sourceUrl) {
    try {
      new URL(sourceUrl);
    } catch {
      return NextResponse.json(
        { error: "sourceUrl must be a valid URL" },
        { status: 400 },
      );
    }
  }

  try {
    const entry = await createManualWorkEntry(decoded.uid, {
      title: body.title.trim().slice(0, 200),
      projectId: body.projectId,
      annotation: body.annotation?.slice(0, 4000),
      source,
      visibility: body.visibility === "public" ? "public" : "private",
      sourceRef: body.operationId,
      rawUrl: sourceUrl,
      providerData: {
        writer: session ? "session" : source,
        sourceUrl,
      },
    });

    // Return the builder's handle so terminal/agent callers (CLI, MCP) can
    // echo the live page URL — "logged · live at /b/<handle>" — instead of a
    // bare success. The page is the payoff; surface where it landed.
    const builder = await getBuilder(decoded.uid);

    // Activation-depth: a work entry landed. Fired after the write succeeds so
    // retention beyond the core funnel is visible. `source` distinguishes a
    // builder typing it (manual) from an integration writing on their behalf
    // (mcp/cli/agent). Awaited per convention (self-catches, never throws).
    await recordDiscoveryEvent("work_logged", {
      builderId: decoded.uid,
      ...(body.projectId ? { projectId: body.projectId } : {}),
      source,
      writer: session ? "session" : source,
      ...(builder?.handle ? { handle: builder.handle } : {}),
    });

    return NextResponse.json(
      { entry, handle: builder?.handle ?? null },
      { status: 201 },
    );
  } catch (err) {
    logger.error("Failed to create work entry:", err);
    return NextResponse.json(
      { error: "Could not save entry. Please try again." },
      { status: 500 },
    );
  }
}
