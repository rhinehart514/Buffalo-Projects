import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { z } from "zod";

import { ROOMS } from "@/data/buffalo-events";
import { enforce, ipIdentifier } from "@/lib/rateLimit";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

/**
 * Public capture endpoint for the temporary /events GTM map.
 *
 * A "claim" here is an interest tag for manual follow-up. Event suggestions
 * and corrections enter a review queue; this endpoint never renders an event
 * as live or verified. No automated email is sent; the founder reaches out by
 * hand. Writes land in the dedicated "eventClaims" collection.
 */

const RELATIONSHIPS = [
  "attended",
  "started_project",
  "volunteered",
  "hosted",
  "adding_event",
  "notify_me",
  "looks_complete",
] as const;

const VALID_EVENT_IDS = new Set(ROOMS.map((r) => r.id));

const ClaimSchema = z
  .object({
    // Honeypot — must stay empty. Real users never see this field.
    company: z.string().max(0).optional().default(""),
    relationship: z.enum(RELATIONSHIPS),
    firstName: z.string().trim().max(80).optional().default(""),
    lastName: z.string().trim().max(80).optional().default(""),
    email: z.string().trim().email().max(160),
    note: z.string().trim().max(1000).optional().default(""),
    eventId: z.string().trim().max(120).optional().default(""),
    eventName: z.string().trim().max(200).optional().default(""),
    // Set by the join flow when a builder arrives via /join?ref=[event-slug]
    // and saves a record. Their handle replaces the name fields there.
    handle: z.string().trim().max(40).optional().default(""),
    context: z
      .enum(["events-gtm", "join-ref"])
      .optional()
      .default("events-gtm"),
  })
  .superRefine((data, ctx) => {
    // The public events map still collects real names; join-ref rows carry a
    // claimed handle instead.
    if (data.context === "events-gtm") {
      if (!data.firstName) {
        ctx.addIssue({
          code: "custom",
          path: ["firstName"],
          message: "Required",
        });
      }
      if (!data.lastName) {
        ctx.addIssue({
          code: "custom",
          path: ["lastName"],
          message: "Required",
        });
      }
    } else if (!data.handle) {
      ctx.addIssue({ code: "custom", path: ["handle"], message: "Required" });
    }
  });

const OK = NextResponse.json({ ok: true });

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = ClaimSchema.safeParse(body);

  // Honeypot tripped (or shape invalid in a bot-ish way): return 200 ok so
  // automated submitters get no useful signal.
  if (!parsed.success) {
    const honeypotTripped =
      typeof (body as { company?: unknown })?.company === "string" &&
      ((body as { company: string }).company.length ?? 0) > 0;
    if (honeypotTripped) {
      return OK;
    }
    return NextResponse.json({ error: "Invalid submission" }, { status: 400 });
  }

  if (parsed.data.company.length > 0) {
    return OK;
  }

  const ip = ipIdentifier(request);
  const burst = await enforce("api.events-claim-public-min", ip);
  if (burst) {
    return burst;
  }
  const daily = await enforce("api.events-claim-public-day", ip);
  if (daily) {
    return daily;
  }

  const {
    relationship,
    firstName,
    lastName,
    email,
    note,
    eventId,
    eventName,
    handle,
    context,
  } = parsed.data;

  // Only persist an eventId we recognize; otherwise treat it as a global tag.
  const resolvedEventId =
    eventId && VALID_EVENT_IDS.has(eventId) ? eventId : null;

  try {
    const ref = adminDb.collection("eventClaims").doc();
    await ref.set({
      eventId: resolvedEventId,
      eventName: eventName || null,
      relationship,
      firstName: firstName || null,
      lastName: lastName || null,
      handle: handle || null,
      email: email.toLowerCase(),
      note: note || null,
      source: context,
      createdAt: FieldValue.serverTimestamp(),
    });
    return OK;
  } catch (err) {
    logger.error("Failed to write events claim", err);
    return NextResponse.json(
      { error: "Could not save right now" },
      { status: 500 },
    );
  }
}
