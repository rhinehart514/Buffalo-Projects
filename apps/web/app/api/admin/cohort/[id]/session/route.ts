import { randomUUID } from "crypto";

import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/adminAuth";
import {
  addSession,
  getCohort,
  setSessionStatus,
} from "@/services/cohortService";
import type { Speaker, SpeakerSource } from "@/types/domain";
import { logger } from "@/utils/logger";

/**
 * POST /api/admin/cohort/[id]/session — schedule a session on a cohort's rhythm
 * and (optionally) assign the weekly speaker who's done it. Admin-gated;
 * server-side write. A Speaker is only ever a real person an operator adds.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized" },
      { status: 403 },
    );
  }

  const { id } = await params;
  try {
    const body = (await request.json()) as {
      index?: number;
      scheduledAt?: string;
      meetingUrl?: string;
      focus?: string;
      speaker?: {
        name?: string;
        didIt?: string;
        source?: SpeakerSource;
        url?: string;
      };
    };

    if (typeof body.index !== "number" || !body.scheduledAt) {
      return NextResponse.json(
        { ok: false, error: "A session needs an index and a scheduled time." },
        { status: 400 },
      );
    }
    const scheduledAt = new Date(body.scheduledAt);
    if (Number.isNaN(scheduledAt.getTime())) {
      return NextResponse.json(
        { ok: false, error: "That scheduled time isn't a valid date." },
        { status: 400 },
      );
    }

    const cohort = await getCohort(id);
    if (!cohort) {
      return NextResponse.json(
        { ok: false, error: "Cohort not found" },
        { status: 404 },
      );
    }

    let speaker: Speaker | undefined;
    if (body.speaker?.name?.trim() && body.speaker?.didIt?.trim()) {
      speaker = {
        id: randomUUID(),
        name: body.speaker.name.trim(),
        didIt: body.speaker.didIt.trim(),
        ...(body.speaker.source ? { source: body.speaker.source } : {}),
        ...(body.speaker.url ? { url: body.speaker.url } : {}),
      };
    }

    const sessionId = await addSession(id, {
      index: body.index,
      scheduledAt,
      ...(body.meetingUrl?.trim()
        ? { meetingUrl: body.meetingUrl.trim() }
        : {}),
      ...(body.focus?.trim() ? { focus: body.focus.trim() } : {}),
      ...(speaker ? { speaker } : {}),
    });

    return NextResponse.json(
      { ok: true, data: { sessionId } },
      { status: 201 },
    );
  } catch (err) {
    logger.error("Add cohort session failed:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to schedule the session" },
      { status: 500 },
    );
  }
}

/** Close a scheduled session as done or canceled. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized" },
      { status: 403 },
    );
  }
  const { id } = await params;
  try {
    const body = (await request.json()) as {
      sessionId?: string;
      status?: "done" | "canceled";
    };
    if (
      !body.sessionId ||
      (body.status !== "done" && body.status !== "canceled")
    ) {
      return NextResponse.json(
        { ok: false, error: "Session and a closing status are required." },
        { status: 400 },
      );
    }
    await setSessionStatus(id, body.sessionId, body.status);
    return NextResponse.json({ ok: true });
  } catch (err) {
    logger.error("Update cohort session failed:", err);
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to update session",
      },
      { status: 409 },
    );
  }
}
