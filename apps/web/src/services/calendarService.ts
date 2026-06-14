// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// GOOGLE CALENDAR SERVICE
//
// The highest non-code keep-alive source. A builder connects Google
// Calendar once (OAuth, refresh-token stored); a daily poll reads recent
// events and creates `source: "calendar"` entries. Calendar is NOISY —
// most events are not "work" (lunches, reminders, recurring standups,
// declined invites). So:
//   1. We CLASSIFY each event with a lightweight heuristic and only draft
//      the ones that look like real work. (The deeper agent-classification
//      is the builder's OWN agent later; this is the honest floor.)
//   2. Even the ones we draft arrive as DRAFTS — never auto-published as
//      "work" — via write-trust (`calendar` → draft: forced private +
//      agentDrafted, the existing dismissible review affordance).
//
// HONESTY: we never invent a meeting, never publish a meeting as shipped
// work, and never claim a calendar event IS work — it's a gentle, owner-
// confirmable suggestion. Idempotency rides on the Google event id.
//
// CREDENTIAL STORAGE (no shared-schema edit): Calendar creds live as
// untyped fields on the builder Firestore doc — `googleCalendarRefreshToken`
// (encrypted), `googleCalendarConnectedAt`, `googleCalendarEmail`. We read
// and write the raw doc directly here rather than through the typed
// `updateBuilder(Partial<Builder>)`, so no field is added to the shared
// `Builder` interface in domain.ts. (See FINAL REPORT — a typed field is
// the cleaner long-term home but is a central edit.)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { FieldValue } from "firebase-admin/firestore";

import { decryptToken, encryptToken } from "@/lib/tokenEncryption";
import { adminDb } from "@/services/firebaseAdmin";

// ── Stored credential shape (untyped on the builder doc) ─────────────

export interface CalendarCredentials {
  /** Encrypted Google OAuth refresh token. */
  googleCalendarRefreshToken?: string;
  /** ISO timestamp the builder connected. */
  googleCalendarConnectedAt?: string;
  /** The Google account email, for display in settings. */
  googleCalendarEmail?: string;
}

function builderRef(builderId: string) {
  return adminDb.collection("builders").doc(builderId);
}

/**
 * Persist Calendar OAuth credentials on the builder doc. The refresh token
 * is encrypted at rest (same helper as the GitHub access token).
 */
export async function storeCalendarCredentials(
  builderId: string,
  creds: { refreshToken: string; email?: string },
): Promise<void> {
  const updates: Record<string, unknown> = {
    googleCalendarRefreshToken: encryptToken(creds.refreshToken),
    googleCalendarConnectedAt: new Date().toISOString(),
    lastActiveAt: FieldValue.serverTimestamp(),
  };
  if (creds.email) {
    updates["googleCalendarEmail"] = creds.email;
  }
  await builderRef(builderId).update(updates);
}

/** Remove Calendar credentials (disconnect). */
export async function clearCalendarCredentials(
  builderId: string,
): Promise<void> {
  await builderRef(builderId).update({
    googleCalendarRefreshToken: FieldValue.delete(),
    googleCalendarConnectedAt: FieldValue.delete(),
    googleCalendarEmail: FieldValue.delete(),
    lastActiveAt: FieldValue.serverTimestamp(),
  });
}

/** Read the stored (encrypted) credentials off the raw builder doc. */
export async function getCalendarCredentials(
  builderId: string,
): Promise<CalendarCredentials | null> {
  const snap = await builderRef(builderId).get();
  if (!snap.exists) {
    return null;
  }
  const data = snap.data() as CalendarCredentials | undefined;
  if (!data?.googleCalendarRefreshToken) {
    return null;
  }
  return {
    googleCalendarRefreshToken: data.googleCalendarRefreshToken,
    googleCalendarConnectedAt: data.googleCalendarConnectedAt,
    googleCalendarEmail: data.googleCalendarEmail,
  };
}

// ── OAuth token exchange (plain fetch, no googleapis SDK) ────────────

const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";

/** Exchange an authorization code for tokens (connect callback). */
export async function exchangeCalendarCode(
  code: string,
  redirectUri: string,
): Promise<{ refreshToken?: string; accessToken?: string }> {
  const clientId = process.env["GOOGLE_CLIENT_ID"];
  const clientSecret = process.env["GOOGLE_CLIENT_SECRET"];
  if (!clientId || !clientSecret) {
    throw new Error("Google OAuth not configured");
  }
  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      code,
      grant_type: "authorization_code",
      redirect_uri: redirectUri,
    }).toString(),
  });
  if (!res.ok) {
    throw new Error(`Google token exchange failed: ${res.status}`);
  }
  const data = (await res.json()) as {
    refresh_token?: string;
    access_token?: string;
  };
  return { refreshToken: data.refresh_token, accessToken: data.access_token };
}

/** Mint a fresh access token from the stored refresh token (poll path). */
export async function refreshCalendarAccessToken(
  refreshToken: string,
): Promise<string | null> {
  const clientId = process.env["GOOGLE_CLIENT_ID"];
  const clientSecret = process.env["GOOGLE_CLIENT_SECRET"];
  if (!clientId || !clientSecret) {
    throw new Error("Google OAuth not configured");
  }
  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }).toString(),
  });
  if (!res.ok) {
    return null;
  }
  const data = (await res.json()) as { access_token?: string };
  return data.access_token ?? null;
}

/** Decrypt the stored refresh token, returning null if it can't be opened. */
export function openCalendarRefreshToken(
  creds: CalendarCredentials,
): string | null {
  if (!creds.googleCalendarRefreshToken) {
    return null;
  }
  try {
    return decryptToken(creds.googleCalendarRefreshToken);
  } catch {
    // Sealed under a different env key (or corrupted) — builder-resolvable
    // via reconnect, not something the poll can fix.
    return null;
  }
}

// ── Google Calendar event normalization + classification ─────────────

/** The slice of a Google Calendar event we read (REST v3 `events.list`). */
export interface GoogleCalendarEvent {
  id?: string;
  status?: string; // "confirmed" | "tentative" | "cancelled"
  summary?: string;
  description?: string;
  htmlLink?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  attendees?: Array<{ self?: boolean; responseStatus?: string }>;
  eventType?: string; // "default" | "outOfOffice" | "focusTime" | "workingLocation" | "birthday"
  transparency?: string; // "opaque" (busy) | "transparent" (free)
  recurringEventId?: string;
}

export interface ClassifiedCalendarEvent {
  eventId: string;
  title: string;
  occurredAt: Date;
  url?: string;
  description?: string;
  /** True when the event looks like real work worth drafting. */
  isWork: boolean;
  /** Plain-language reason (for logs / debugging — never user-facing). */
  reason: string;
}

// Words that strongly suggest the event is NOT shippable work. Lowercased,
// matched as substrings against the title.
const NON_WORK_HINTS = [
  "lunch",
  "dinner",
  "breakfast",
  "coffee",
  "birthday",
  "holiday",
  "vacation",
  "pto",
  "out of office",
  "ooo",
  "dentist",
  "doctor",
  "appointment",
  "gym",
  "workout",
  "commute",
  "break",
  "reminder",
  "block",
  "focus time",
  "do not schedule",
  "busy",
  "lunch break",
];

// Words that suggest the event IS work-shaped (a session where something
// gets built / shipped / decided). Lowercased substring match on the title.
const WORK_HINTS = [
  "ship",
  "launch",
  "deploy",
  "build",
  "demo",
  "review",
  "design",
  "sprint",
  "standup",
  "stand-up",
  "planning",
  "kickoff",
  "kick-off",
  "sync",
  "pairing",
  "pair",
  "spec",
  "milestone",
  "release",
  "retro",
  "hackathon",
  "workshop",
  "build session",
  "deep work",
  "coding",
  "implementation",
];

function eventStartDate(event: GoogleCalendarEvent): Date | null {
  const raw = event.start?.dateTime ?? event.start?.date;
  if (!raw) {
    return null;
  }
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Honest, lightweight heuristic: decide whether a calendar event looks like
 * real work worth surfacing as a dismissible draft. Conservative by design —
 * when unsure, we DON'T draft (a missed event is better than noise the
 * builder has to dismiss). The builder's own agent does the deeper read later.
 *
 * Rules (in order):
 *  - skip cancelled events and events the builder declined
 *  - skip all-day events, out-of-office / focus-time / birthday event types,
 *    and "free"/transparent blocks (not real work sessions)
 *  - skip when the title clearly reads as a non-work errand
 *  - draft when the title clearly reads as work-shaped
 *  - otherwise: a multi-attendee, busy, timed meeting is a weak yes; a solo
 *    untitled-ish block is a no.
 */
export function classifyCalendarEvent(
  event: GoogleCalendarEvent,
): ClassifiedCalendarEvent | null {
  const eventId = event.id?.trim();
  const occurredAt = eventStartDate(event);
  if (!eventId || !occurredAt) {
    return null;
  }

  const title = (event.summary ?? "").trim();
  const lower = title.toLowerCase();
  const base: Omit<ClassifiedCalendarEvent, "isWork" | "reason"> = {
    eventId,
    title: title || "Untitled event",
    occurredAt,
    ...(event.htmlLink ? { url: event.htmlLink } : {}),
    ...(event.description ? { description: event.description } : {}),
  };

  const no = (reason: string): ClassifiedCalendarEvent => ({
    ...base,
    isWork: false,
    reason,
  });
  const yes = (reason: string): ClassifiedCalendarEvent => ({
    ...base,
    isWork: true,
    reason,
  });

  if (event.status === "cancelled") {
    return no("cancelled");
  }
  // Builder declined this invite — not their work.
  const self = event.attendees?.find((a) => a.self);
  if (self?.responseStatus === "declined") {
    return no("declined");
  }
  // All-day events (date, not dateTime) are rarely a work session.
  if (!event.start?.dateTime && event.start?.date) {
    return no("all-day");
  }
  // Non-work Google event types.
  if (
    event.eventType &&
    ["outOfOffice", "focusTime", "workingLocation", "birthday"].includes(
      event.eventType,
    )
  ) {
    return no(`eventType:${event.eventType}`);
  }
  // "Free" / transparent blocks are not busy work sessions.
  if (event.transparency === "transparent") {
    return no("transparent");
  }
  if (!title) {
    return no("no-title");
  }
  if (NON_WORK_HINTS.some((w) => lower.includes(w))) {
    return no("non-work-keyword");
  }
  if (WORK_HINTS.some((w) => lower.includes(w))) {
    return yes("work-keyword");
  }
  // Weak signal: a timed meeting with other people, marked busy, is plausibly
  // work. A solo timed block with no work keyword is not drafted.
  const otherAttendees = (event.attendees ?? []).filter((a) => !a.self);
  if (otherAttendees.length >= 1) {
    return yes("multi-attendee-meeting");
  }
  return no("solo-block-no-keyword");
}

/**
 * Idempotent sourceRef for a calendar-derived work entry. Stable per Google
 * event id so re-polling the same event is a safe noop in
 * `createWorkEntryIdempotent`.
 */
export function calendarSourceRef(eventId: string): string {
  return `calendar:${eventId}`;
}
