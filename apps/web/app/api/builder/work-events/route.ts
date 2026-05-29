import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import {
  createRawWorkEventIdempotent,
  getRawWorkEvents,
  getWorkActivityHeatMap,
} from "@/services/rawWorkEventService";
import type { RawWorkEventSource } from "@/types/domain";
import { logger } from "@/utils/logger";

const RAW_EVENT_SOURCES = [
  "github_push",
  "github_commit",
  "github_release",
  "mcp_call",
  "cli_push",
  "manual",
  "artifact_parse",
] as const satisfies readonly RawWorkEventSource[];

function parseDate(value: string | null): Date | undefined {
  if (!value) {
    return undefined;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function parseSource(value: string | null): RawWorkEventSource | undefined {
  return value && (RAW_EVENT_SOURCES as readonly string[]).includes(value)
    ? (value as RawWorkEventSource)
    : undefined;
}

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const days = Math.min(
    Math.max(parseInt(url.searchParams.get("days") ?? "91", 10) || 91, 1),
    366,
  );
  const from = parseDate(url.searchParams.get("from"));
  const to = parseDate(url.searchParams.get("to"));
  const source = parseSource(url.searchParams.get("source"));
  const includeEvents = url.searchParams.get("includeEvents") === "1";

  try {
    const heatMap = await getWorkActivityHeatMap(decoded.uid, {
      days,
      from,
      to,
    });
    const events = includeEvents
      ? await getRawWorkEvents(decoded.uid, {
          from,
          to,
          source,
          limit: Math.min(
            parseInt(url.searchParams.get("limit") ?? "50", 10) || 50,
            200,
          ),
        })
      : undefined;

    return NextResponse.json({
      heatMap,
      ...(events ? { events } : {}),
    });
  } catch (err) {
    logger.error("Failed to read work events:", err);
    return NextResponse.json(
      { error: "Could not load work activity." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    source?: string;
    sourceRef?: string;
    rawTitle?: string;
    rawSummary?: string;
    rawUrl?: string;
    projectId?: string;
  } | null;
  const source = parseSource(body?.source ?? null);
  const sourceRef = body?.sourceRef?.trim();
  if (!source || !sourceRef) {
    return NextResponse.json(
      { error: "source and sourceRef are required" },
      { status: 400 },
    );
  }

  try {
    const result = await createRawWorkEventIdempotent(decoded.uid, {
      source,
      sourceRef,
      rawTitle: body?.rawTitle?.slice(0, 200),
      rawSummary: body?.rawSummary?.slice(0, 1000),
      rawUrl: body?.rawUrl,
      projectId: body?.projectId,
      extractionStatus: "pending",
      providerData: { writer: "owner-api" },
    });
    return NextResponse.json(result, { status: result.created ? 201 : 200 });
  } catch (err) {
    logger.error("Failed to create work event:", err);
    return NextResponse.json(
      { error: "Could not save work event." },
      { status: 500 },
    );
  }
}
