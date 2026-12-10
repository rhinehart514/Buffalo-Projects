import { createHash, randomBytes } from "node:crypto";

import { z } from "zod";

import {
  INBOX_CONTENT_RETENTION_DAYS,
  type InboxCandidate,
  type InboxMessage,
} from "./contracts";

import { eventWording } from "@/events/organizationRecord";
import type { EventSourceRecord } from "@/events/schema";
import { PUBLIC_SITE_URL } from "@/lib/publicPages";

/**
 * A person asks to host an event (ADR 0008). The request is an Inbox message
 * with one drafted event, so it waits in the same review queue as tips and
 * newsletters and goes live only when an admin approves it. Nothing about it
 * is public before then: no record, no page, no feed.
 */

const timeSchema = z.string().refine((value) => {
  const at = Date.parse(value);
  return Number.isFinite(at) && /(?:Z|[+-]\d{2}:\d{2})$/u.test(value);
}, "A time with its offset");

export const hostRequestSchema = z
  .object({
    title: z.string().trim().min(1).max(160),
    description: z.string().trim().min(1).max(2000),
    /** The host's name as it will show: "Hosted by …". A person, not an org. */
    hostName: z.string().trim().min(1).max(80),
    startsAt: timeSchema,
    endsAt: timeSchema.nullable(),
    venue: z.string().trim().min(1).max(160),
    /** Sign up on the event's own page, each spot this long; null links out. */
    lineup: z
      .object({ slotMinutes: z.number().int().min(1).max(30) })
      .strict()
      .nullable(),
    url: z
      .string()
      .trim()
      .max(2000)
      .url()
      .refine((value) => {
        const url = new URL(value);
        return url.protocol === "https:" && !url.username && !url.password;
      }, "An https link without credentials")
      .nullable(),
    /** Hosted for one of the person's projects, from their canvas. Private. */
    projectId: z
      .string()
      .regex(/^[A-Za-z0-9_-]{1,128}$/u)
      .nullable()
      .optional(),
  })
  .strict()
  .superRefine((request, context) => {
    if (!request.lineup && !request.url) {
      context.addIssue({
        code: "custom",
        path: ["url"],
        message: "Say where people sign up.",
      });
    }
    if (
      request.endsAt &&
      Date.parse(request.endsAt) <= Date.parse(request.startsAt)
    ) {
      context.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "An event ends after it starts.",
      });
    }
  });
export type HostRequest = z.infer<typeof hostRequestSchema>;

/** The inbox message id for an event a person asked to host. */
export function hostMessageId(eventId: string): string {
  return createHash("sha256").update(`host-request:${eventId}`).digest("hex");
}

export function hostedEventId(): string {
  return `hosted-${randomBytes(6).toString("hex")}`;
}

/** The request as an Inbox message holding its one drafted event. */
export function hostRequestMessage(
  request: HostRequest,
  person: { uid: string; eventId: string },
  now: Date,
): InboxMessage {
  const wording = eventWording(request.startsAt, request.endsAt);
  const record: EventSourceRecord = {
    id: person.eventId,
    name: request.title,
    eventFamily: request.hostName,
    type: "event",
    status: "upcoming",
    dateOrCadence: wording,
    host: request.hostName,
    venue: request.venue,
    audience: "anyone",
    sourceUrl: request.url ?? `${PUBLIC_SITE_URL}/events/${person.eventId}`,
    imagePath: null,
    imageAlt: null,
    imageSourceUrl: null,
    startDate: wording.slice(0, 10),
    isRecurring: false,
    feedId: null,
    description: request.description,
  };
  const candidate: InboxCandidate = {
    id: "event",
    record,
    evidence: {
      name: request.title,
      date: wording.slice(0, 10),
      venue: request.venue,
      url: request.url ?? undefined,
    },
    needsReview: [],
    possibleDuplicates: [],
    status: "pending",
    lineup: request.lineup
      ? {
          slotMinutes: request.lineup.slotMinutes,
          startsAt: request.startsAt,
          endsAt: request.endsAt,
        }
      : null,
    forProject: request.projectId ?? null,
    reviewedAt: null,
    reviewedBy: null,
    reviewReason: null,
  };
  const at = now.toISOString();
  return {
    id: hostMessageId(person.eventId),
    resendEmailId: `host-request:${person.eventId}`,
    route: { kind: "person", uid: person.uid, name: request.hostName },
    subject: request.title,
    senderDomain: null,
    authentication: null,
    attachmentCount: 0,
    status: "in_review",
    extractionNote:
      "Asked to host from Buffalo Projects; reviewed before it goes live.",
    content: request.description,
    contentExpiresAt: new Date(
      now.getTime() + INBOX_CONTENT_RETENTION_DAYS * 86_400_000,
    ).toISOString(),
    candidates: [candidate],
    receivedAt: at,
    updatedAt: at,
  };
}

/** What the person who asked sees about their request. */
export interface HostRequestState {
  readonly eventId: string;
  readonly name: string;
  readonly when: string;
  readonly status: "waiting" | "live" | "declined";
  readonly note: string | null;
  /** The facts as asked, so the canvas can draw the night's poster. */
  readonly startsAt: string | null;
  readonly venue: string;
  readonly hostName: string;
  readonly description: string;
  /** Null when people sign up on another site. */
  readonly slotMinutes: number | null;
  readonly projectId: string | null;
}

export function hostRequestState(
  message: InboxMessage,
): HostRequestState | null {
  const candidate = message.candidates[0];
  if (message.route.kind !== "person" || !candidate) {
    return null;
  }
  return {
    eventId: candidate.record.id,
    name: candidate.record.name,
    when: candidate.record.dateOrCadence,
    status:
      candidate.status === "approved"
        ? "live"
        : candidate.status === "rejected"
          ? "declined"
          : "waiting",
    note: candidate.status === "rejected" ? candidate.reviewReason : null,
    startsAt: candidate.lineup?.startsAt ?? null,
    venue: candidate.record.venue,
    hostName: candidate.record.host,
    description: candidate.record.description ?? "",
    slotMinutes: candidate.lineup?.slotMinutes ?? null,
    projectId: candidate.forProject ?? null,
  };
}

/**
 * The person who hosts an approved event, and its lineup terms, so they and
 * only they run its lineup. Null for anything not approved.
 */
export function approvedPersonHost(
  message: InboxMessage | null,
  eventId: string,
): {
  readonly uid: string;
  readonly lineup: NonNullable<InboxCandidate["lineup"]> | null;
} | null {
  const candidate = message?.candidates[0];
  if (
    message?.route.kind !== "person" ||
    !candidate ||
    candidate.status !== "approved" ||
    candidate.record.id !== eventId
  ) {
    return null;
  }
  return { uid: message.route.uid, lineup: candidate.lineup ?? null };
}
