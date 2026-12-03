import { createHash } from "node:crypto";

import type { ProjectAsk } from "./contracts";
import { askIsRunning } from "./lifecycle";

import { calendarDay, dayNumber } from "@/time/buffaloDate";

/** What the owner approved: exactly the words and the day a reader is shown. */
export function askFingerprint(
  ask: Pick<ProjectAsk, "kind" | "title" | "text" | "reach" | "expiresOn">,
): string {
  return createHash("sha256")
    .update(
      JSON.stringify([ask.kind, ask.title, ask.text, ask.reach, ask.expiresOn]),
    )
    .digest("hex");
}

/** Published with the owner's approval, still the words they approved. */
export function askIsApproved(ask: ProjectAsk): boolean {
  return (
    ask.publication === "published" &&
    ask.approvedAt !== null &&
    ask.sourceFingerprint === askFingerprint(ask)
  );
}

export function askIsOpen(ask: ProjectAsk, now: Date): boolean {
  return askIsApproved(ask) && askIsRunning(ask, now);
}

export function validateAskExpiry(expiresOn: string, now: Date): void {
  const distance = dayNumber(expiresOn) - dayNumber(calendarDay(now));
  if (distance < 0 || distance > 90) {
    throw new RangeError(
      "Choose an expiry from today through 90 days from now",
    );
  }
}

export type AskStatusFilter = "open" | "all";

/** `?status=` on a public list: open ones by default, or every approved ask. */
export function askStatusFilter(value: string | null): AskStatusFilter | null {
  return value === null || value === "open" || value === "all"
    ? (value ?? "open")
    : null;
}

export type PublicAsk = NonNullable<ReturnType<typeof publicAsk>>;

export function publicAsk(ask: ProjectAsk, now: Date) {
  if (!askIsApproved(ask)) {
    return null;
  }
  const status =
    ask.lifecycle === "resolved"
      ? ("resolved" as const)
      : ask.expiresOn < calendarDay(now)
        ? ("expired" as const)
        : ("open" as const);
  return {
    id: ask.id,
    revision: ask.revision,
    title: ask.title,
    text: ask.text,
    kind: ask.kind,
    reach: ask.reach,
    expiresOn: ask.expiresOn,
    status,
    resolution: ask.resolution,
    updatedAt: ask.updatedAt,
    url: `https://buffaloprojects.com/asks/${ask.id}`,
    responseUrl:
      status === "open"
        ? `https://buffaloprojects.com/asks/${ask.id}#respond`
        : null,
  };
}

export function askJsonFeed(
  asks: readonly PublicAsk[],
  nextCursor: string | null,
) {
  return {
    version: "https://jsonfeed.org/version/1.1",
    title: "Buffalo Projects asks and offers",
    home_page_url: "https://buffaloprojects.com/builders?show=asks",
    feed_url: "https://buffaloprojects.com/feeds/asks.json",
    items: asks.map((ask) => ({
      id: ask.url,
      url: ask.url,
      title: ask.title,
      content_text: ask.text,
      date_modified: ask.updatedAt,
      _buffalo: {
        revision: ask.revision,
        expiresOn: ask.expiresOn,
        kind: ask.kind,
        reach: ask.reach,
        status: ask.status,
        resolution: ask.resolution,
        canonicalId: ask.id,
      },
    })),
    _buffalo: {
      nextCursor,
      reconciliation:
        "Recheck canonical IDs before redistributing. Withdrawal cannot retract previously sent email, exports or third-party copies.",
      contact:
        "Respond at the canonical page. This feed contains no private contact details or participant identities.",
    },
  };
}
