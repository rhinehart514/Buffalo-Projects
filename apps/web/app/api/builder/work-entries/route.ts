import { NextResponse } from "next/server";
import { z, ZodError } from "zod";

import { verifyApiKey } from "@/lib/apiKeyAuth";
import {
  assertWorkEntryCapacity,
  BuilderCapError,
  builderCapResponse,
} from "@/lib/builderCaps";
import { verifyBuilderSubject } from "@/lib/networkAuth";
import { enforce } from "@/lib/rateLimit";
import { scheduleSkillRefresh } from "@/projects/skills/server";
import { getBuilder } from "@/services/domainService";
import {
  getWorkEntries,
  getOwnWorkEntriesPage,
  getAuthorizedProjectWorkEntries,
  WorkEntryAccessError,
  createManualWorkEntry,
  manualWorkEntryRequestSchema,
} from "@/services/workEntryService";
import type { WorkEntrySource } from "@/types/domain";
import { logger } from "@/utils/logger";

function parseLimit(value: string | null): number {
  if (value === null || value.trim() === "") {
    return 50;
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return 50;
  }
  return Math.min(100, Math.max(1, Math.trunc(parsed)));
}

/**
 * GET /api/builder/work-entries
 * Returns paginated work entries for the authenticated builder.
 */
export async function GET(request: Request) {
  const decoded =
    (await verifyBuilderSubject(request, { requireBuilder: true })) ??
    (await verifyApiKey(request));
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const limit = parseLimit(url.searchParams.get("limit"));
  const projectId = url.searchParams.get("projectId") ?? undefined;
  const own = url.searchParams.get("own");
  if (own === "1") {
    const sourceParam = url.searchParams.get("source");
    const source = sourceParam
      ? z
          .enum(["manual", "github", "mcp", "cli", "agent"])
          .safeParse(sourceParam)
      : null;
    const cursor = url.searchParams.get("cursor") ?? undefined;
    if (
      (source && !source.success) ||
      (cursor && !/^[A-Za-z0-9_-]{1,256}$/.test(cursor))
    ) {
      return NextResponse.json(
        { error: "Invalid work entry query" },
        { status: 400 },
      );
    }
    try {
      const page = await getOwnWorkEntriesPage(decoded.uid, {
        limit,
        projectId,
        cursor,
        source: source?.success ? source.data : undefined,
      });
      return NextResponse.json(page);
    } catch (error) {
      if (
        error instanceof Error &&
        error.message === "Invalid work entry cursor."
      ) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      throw error;
    }
  }

  try {
    const entries = projectId
      ? await getAuthorizedProjectWorkEntries(decoded.uid, projectId, { limit })
      : await getWorkEntries(decoded.uid, { limit });
    return NextResponse.json({ entries });
  } catch (error) {
    if (
      projectId &&
      error instanceof Error &&
      error.message === "Project not found or caller lacks view authority"
    ) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    throw error;
  }
}

/**
 * POST /api/builder/work-entries
 * Create a manual work entry.
 */
export async function POST(request: Request) {
  // A Firebase session is the builder typing it themselves; an API key is an
  // integration (the MCP server / CLI) logging on the builder's behalf. The
  // auth path that succeeds decides the actor shown on the work log.
  const session = await verifyBuilderSubject(request, { requireBuilder: true });
  const decoded = session ?? (await verifyApiKey(request));
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const limited = await enforce("api.write", decoded.uid);
  if (limited) {
    return limited;
  }

  let body;
  try {
    body = manualWorkEntryRequestSchema.parse(await request.json());
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof ZodError
            ? "Work entry fields are invalid"
            : "Request body must be valid JSON",
      },
      { status: 400 },
    );
  }

  // Narrative is optional; when any line is present we persist all three
  // (empty strings for the omitted ones) so the render and JSON twin can rely
  // on a stable shape. Each line is capped like an annotation.
  const hasNarrative =
    !!body.narrative &&
    [body.narrative.shipped, body.narrative.learned, body.narrative.next].some(
      (value) => value?.trim(),
    );
  const narrative = hasNarrative
    ? {
        shipped: body.narrative?.shipped ?? "",
        learned: body.narrative?.learned ?? "",
        next: body.narrative?.next ?? "",
      }
    : undefined;

  const metric = body.metric;
  const evidenceLinks = body.evidenceLinks;
  const photoUrls = body.photoUrls;

  // Integration writers may name themselves (mcp/cli/agent); anything else from
  // an API key defaults to "mcp". Session writes are always "manual".
  const INTEGRATION_SOURCES = ["mcp", "cli", "agent"] as const;
  const source: WorkEntrySource = session
    ? "manual"
    : (INTEGRATION_SOURCES as readonly string[]).includes(body.source ?? "")
      ? (body.source as WorkEntrySource)
      : "mcp";
  const sourceUrl = body.sourceUrl;
  const attributedEvidenceLinks = Array.from(
    new Set([...(evidenceLinks ?? []), ...(sourceUrl ? [sourceUrl] : [])]),
  );

  try {
    await assertWorkEntryCapacity(decoded.uid);
    const entry = await createManualWorkEntry(decoded.uid, {
      title: body.title,
      projectId: body.projectId,
      annotation: body.annotation,
      source,
      visibility: body.visibility === "public" ? "public" : "private",
      sourceRef: body.operationId,
      ...(narrative ? { narrative } : {}),
      ...(metric ? { metric } : {}),
      ...(attributedEvidenceLinks.length > 0
        ? { evidenceLinks: attributedEvidenceLinks }
        : {}),
      ...(photoUrls ? { photoUrls } : {}),
    });

    // Return the builder's handle so terminal/agent callers (CLI, MCP) can
    // echo the live page URL — "logged · live at /b/<handle>" — instead of a
    // bare success. The page is the payoff; surface where it landed.
    const builder = await getBuilder(decoded.uid);
    scheduleSkillRefresh(decoded.uid);

    return NextResponse.json(
      { entry, handle: builder?.handle ?? null },
      { status: 201 },
    );
  } catch (err) {
    if (err instanceof BuilderCapError) {
      return builderCapResponse(err);
    }
    if (err instanceof WorkEntryAccessError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    if (err instanceof ZodError) {
      return NextResponse.json(
        { error: "Work entry fields are invalid" },
        { status: 400 },
      );
    }
    logger.error("Failed to create work entry:", err);
    return NextResponse.json(
      { error: "Could not save entry. Please try again." },
      { status: 500 },
    );
  }
}
