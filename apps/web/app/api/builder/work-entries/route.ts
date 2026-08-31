import { NextResponse } from "next/server";

import { verifyApiKey } from "@/lib/apiKeyAuth";
import { verifyAuth } from "@/lib/auth";
import { getBuilder } from "@/services/domainService";
import {
  getWorkEntries,
  getAuthorizedProjectWorkEntries,
  createManualWorkEntry,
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
  const decoded = (await verifyAuth(request)) ?? (await verifyApiKey(request));
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const limit = parseLimit(url.searchParams.get("limit"));
  const projectId = url.searchParams.get("projectId") ?? undefined;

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
    // Milestone-grade fields (storage convergence): a shipped/learned/next
    // reflection, a headline metric, and evidence/photo links.
    narrative?: { shipped?: unknown; learned?: unknown; next?: unknown };
    metric?: { label?: unknown; value?: unknown; unit?: unknown };
    evidenceLinks?: unknown;
    photoUrls?: unknown;
  };

  if (!body.title?.trim()) {
    return NextResponse.json({ error: "Title is required" }, { status: 400 });
  }

  // Narrative is optional; when any line is present we persist all three
  // (empty strings for the omitted ones) so the render and JSON twin can rely
  // on a stable shape. Each line is capped like an annotation.
  const str = (v: unknown): string =>
    typeof v === "string" ? v.slice(0, 4000) : "";
  const hasNarrative =
    !!body.narrative &&
    [body.narrative.shipped, body.narrative.learned, body.narrative.next].some(
      (v) => typeof v === "string" && v.trim(),
    );
  const narrative = hasNarrative
    ? {
        shipped: str(body.narrative!.shipped),
        learned: str(body.narrative!.learned),
        next: str(body.narrative!.next),
      }
    : undefined;

  const METRIC_UNITS = ["usd", "count", "percent"] as const;
  const metric =
    body.metric &&
    typeof body.metric.label === "string" &&
    body.metric.label.trim() &&
    typeof body.metric.value === "number" &&
    (METRIC_UNITS as readonly string[]).includes(String(body.metric.unit))
      ? {
          label: body.metric.label.slice(0, 120),
          value: body.metric.value,
          unit: body.metric.unit as "usd" | "count" | "percent",
        }
      : undefined;

  const toUrlList = (v: unknown): string[] | undefined => {
    if (!Array.isArray(v)) {
      return undefined;
    }
    const links = v
      .filter((u): u is string => typeof u === "string" && u.trim().length > 0)
      .slice(0, 12);
    return links.length > 0 ? links : undefined;
  };
  const evidenceLinks = toUrlList(body.evidenceLinks);
  const photoUrls = toUrlList(body.photoUrls);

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
  const attributedEvidenceLinks = Array.from(
    new Set([...(evidenceLinks ?? []), ...(sourceUrl ? [sourceUrl] : [])]),
  );

  try {
    const entry = await createManualWorkEntry(decoded.uid, {
      title: body.title.trim().slice(0, 200),
      projectId: body.projectId,
      annotation: body.annotation?.slice(0, 4000),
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
