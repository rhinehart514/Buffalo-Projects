import { NextResponse } from "next/server";

import { isAuthorizedCron } from "@/lib/cronAuth";
import {
  calendarSourceRef,
  classifyCalendarEvent,
  getCalendarCredentials,
  openCalendarRefreshToken,
  refreshCalendarAccessToken,
  type GoogleCalendarEvent,
} from "@/services/calendarService";
import { listActiveBuilders } from "@/services/domainService";
import { createManualWorkEntry } from "@/services/workEntryService";
import { logger } from "@/utils/logger";

// Stay under Vercel's function cap; report builders not reached this run.
const DEADLINE_MS = 50_000;
// How far back to look each run. The poll is daily; a small overlap window is
// fine because writes are idempotent on the Google event id.
const LOOKBACK_MS = 36 * 60 * 60 * 1000;
const MAX_EVENTS_PER_BUILDER = 25;

/**
 * POST /api/cron/calendar-poll
 *
 * Daily poll of every builder with Google Calendar connected. Reads recent
 * events, classifies which look like real work, and creates `source:
 * "calendar"` entries for those. Write-trust forces calendar entries to
 * DRAFTS (private + agentDrafted) — they surface as dismissible suggestions,
 * never auto-published as "work". Mirrors the github-sync cron's shape +
 * auth. Idempotent: re-polling the same event is a safe noop.
 */
export async function POST(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const startTime = Date.now();
  let drafted = 0;
  let scanned = 0;
  let skipped = 0;
  let failed = 0;

  try {
    const builders = await listActiveBuilders();
    let deadlineHit = false;

    for (const candidate of builders) {
      if (Date.now() - startTime > DEADLINE_MS) {
        deadlineHit = true;
        break;
      }
      try {
        const creds = await getCalendarCredentials(candidate.uid);
        if (!creds) {
          continue;
        }
        const refreshToken = openCalendarRefreshToken(creds);
        if (!refreshToken) {
          // Sealed under a different key / corrupted — builder reconnects.
          skipped++;
          continue;
        }
        const accessToken = await refreshCalendarAccessToken(refreshToken);
        if (!accessToken) {
          skipped++;
          continue;
        }

        const timeMin = new Date(Date.now() - LOOKBACK_MS).toISOString();
        const timeMax = new Date().toISOString();
        const params = new URLSearchParams({
          timeMin,
          timeMax,
          singleEvents: "true",
          orderBy: "startTime",
          maxResults: String(MAX_EVENTS_PER_BUILDER),
        });
        const res = await fetch(
          `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params.toString()}`,
          { headers: { Authorization: `Bearer ${accessToken}` } },
        );
        if (!res.ok) {
          skipped++;
          continue;
        }
        const body = (await res.json()) as { items?: GoogleCalendarEvent[] };
        const events = body.items ?? [];

        for (const event of events) {
          scanned++;
          const classified = classifyCalendarEvent(event);
          if (!classified || !classified.isWork) {
            continue;
          }
          // source: "calendar" → write-trust forces this to a DRAFT
          // (private + agentDrafted). Idempotent on the Google event id: a
          // re-polled event maps to the same rawEvent sourceRef and is a safe
          // noop inside createManualWorkEntry.
          await createManualWorkEntry(candidate.uid, {
            title: classified.title,
            source: "calendar",
            sourceRef: calendarSourceRef(classified.eventId),
            ...(classified.description
              ? { annotation: classified.description.slice(0, 500) }
              : {}),
            rawUrl: classified.url,
            providerData: {
              googleEventId: classified.eventId,
              classifiedReason: classified.reason,
            },
            // The poll path is an agent-style write; mark it so write-trust
            // and presence treat it as agent-drafted.
            agentDrafted: true,
          });
          // Count work-shaped events we drafted this run. (The create path is
          // idempotent and does not expose a created flag, so this is "events
          // routed to a draft", not "net-new rows".)
          drafted++;
        }
      } catch (err) {
        logger.error(`Calendar poll failed for ${candidate.uid}:`, err);
        failed++;
      }
    }

    const duration = Date.now() - startTime;
    if (deadlineHit) {
      logger.warn(
        `Calendar poll hit ${DEADLINE_MS}ms deadline; some builders not reached`,
      );
    }
    logger.info(
      `Calendar poll complete: ${drafted} drafted from ${scanned} events, ${skipped} skipped, ${failed} failed in ${duration}ms`,
    );

    return NextResponse.json({
      success: true,
      drafted,
      scanned,
      skipped,
      failed,
      durationMs: duration,
    });
  } catch (err) {
    logger.error("Calendar poll cron failed:", err);
    return NextResponse.json({ error: "Cron failed" }, { status: 500 });
  }
}

export const GET = POST;
