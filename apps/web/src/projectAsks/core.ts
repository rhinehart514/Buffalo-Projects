import type { ProjectAsk } from "./contracts";

import { calendarDay, dayNumber } from "@/building/calendar";

export function askIsOpen(ask: ProjectAsk, now: Date): boolean {
  return (
    ask.publication === "published" &&
    ask.approvedAt !== null &&
    ask.lifecycle === "open" &&
    ask.expiresOn >= calendarDay(now)
  );
}

export function validateAskExpiry(expiresOn: string, now: Date): void {
  const distance = dayNumber(expiresOn) - dayNumber(calendarDay(now));
  if (distance < 0 || distance > 90)
    {throw new RangeError(
      "Choose an expiry from today through 90 days from now",
    );}
}

export function publicAsk(ask: ProjectAsk, now: Date) {
  if (ask.publication !== "published" || ask.approvedAt === null) {return null;}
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
    expiresOn: ask.expiresOn,
    status,
    resolution: ask.resolution,
    updatedAt: ask.updatedAt,
    url: `https://buffaloprojects.com/asks/${ask.id}`,
    responseUrl: `https://buffaloprojects.com/asks/${ask.id}#respond`,
  };
}

export function askJsonFeed(
  asks: readonly NonNullable<ReturnType<typeof publicAsk>>[],
  nextCursor: string | null,
) {
  return {
    version: "https://jsonfeed.org/version/1.1",
    title: "Buffalo Projects asks and offers",
    home_page_url: "https://buffaloprojects.com/shipped#asks",
    feed_url: "https://buffaloprojects.com/feeds/asks.json",
    items: asks
      .filter((ask) => ask.status === "open")
      .map((ask) => ({
        id: ask.url,
        url: ask.url,
        title: ask.title,
        content_text: ask.text,
        date_modified: ask.updatedAt,
        _buffalo: {
          revision: ask.revision,
          expiresOn: ask.expiresOn,
          kind: ask.kind,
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
