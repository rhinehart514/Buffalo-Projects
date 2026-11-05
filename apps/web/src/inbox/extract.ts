// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// INBOX EXTRACTION
// Reads events from a sanitized email with the same page reader the daily
// refresh uses for plain pages (pageEvents.ts): code proposes quoted spans,
// Jev picks among them, code parses every value. Each draft is then checked
// against the email text, flagged for anything a reviewer must confirm, and
// compared with published events. Drafts are never published from here.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import {
  InboxEvidenceSchema,
  type InboxCandidate,
  type InboxRoute,
  type NeedsReviewReason,
} from "./contracts";
import { INBOX_BASE_URL, linkedHosts } from "./sanitize";

import { eventCandidatePairs } from "@/events/dedupe";
import type { EventFeed } from "@/events/feeds";
import { pageBlocks } from "@/events/pageBlocks";
import { readPageEvents } from "@/events/pageEvents";
import type { EventSourceRecord } from "@/events/schema";
import { isQuoted } from "@/services/groundedExtraction";
import type { JevRunner, JevStats } from "@/services/jev";
import { todayIso as localDate } from "@/time/buffaloDate";

/** Name used for a community tip until the reviewer names the host. */
export const TIP_HOST = "Community tip";

/** The email says, in so many words, that the public can come. */
const PUBLIC_SIGNAL =
  /\b(?:open to (?:the )?(?:public|all|everyone)|all (?:are )?welcome|everyone (?:is )?welcome|free (?:and open|admission|to attend|event)|tickets?|register|registration|rsvp|sign up|admission)\b/i;
/** The email limits who can come; a reviewer must decide. */
const PRIVATE_SIGNAL =
  /\b(?:members[- ]only|invite[- ]only|invitation only|by invitation|private event|closed event|staff only)\b/i;

export function inboxFeed(route: InboxRoute, markdown: string): EventFeed {
  const name =
    route.kind === "organization" ? route.organizationName : TIP_HOST;
  const hosts = linkedHosts(markdown);
  return {
    id:
      route.kind === "organization"
        ? `inbox-${route.organizationSlug}`.slice(0, 80).replace(/-+$/, "")
        : "inbox-tips",
    organization: name,
    format: "page",
    url: INBOX_BASE_URL,
    relevance: "all",
    allowedHosts: hosts.length > 0 ? hosts : [new URL(INBOX_BASE_URL).hostname],
    scope: "wny-or-online",
    defaults: { eventFamily: name, type: "", audience: "" },
  };
}

/** The text of the block that names this event on this date. */
function blockText(
  markdown: string,
  now: Date,
  quotes: readonly string[],
): string {
  return (
    pageBlocks(markdown, now).find((block) =>
      quotes.every((quote) => block.text.includes(quote)),
    )?.text ?? ""
  );
}

function reviewReasons(hasLink: boolean, text: string): NeedsReviewReason[] {
  const reasons: NeedsReviewReason[] = [];
  if (PRIVATE_SIGNAL.test(text) || (!hasLink && !PUBLIC_SIGNAL.test(text))) {
    reasons.push("publicness");
  }
  if (!hasLink) {
    reasons.push("link");
  }
  return reasons;
}

/** Published upcoming events this draft may repeat, by id or by name and date. */
function duplicatesOf(
  record: EventSourceRecord,
  published: readonly EventSourceRecord[],
  today: string,
): InboxCandidate["possibleDuplicates"] {
  const probe = { ...record, feedId: "inbox" };
  const matches = new Map<string, EventSourceRecord>();
  for (const other of published) {
    if (other.id === record.id) {
      matches.set(other.id, other);
    }
  }
  for (const pair of eventCandidatePairs(
    [
      probe,
      ...published.filter((other) => other.startDate === record.startDate),
    ],
    today,
  )) {
    const other = pair.left === probe ? pair.right : pair.left;
    if (pair.left === probe || pair.right === probe) {
      matches.set(other.id, other);
    }
  }
  return [...matches.values()].map((other) => ({
    id: other.id,
    name: other.name,
    dateOrCadence: other.dateOrCadence,
  }));
}

export interface InboxExtraction {
  /** Null when Jev made no decision (no key and nothing cached). */
  readonly candidates: InboxCandidate[] | null;
  readonly note: string | null;
}

export async function extractInboxEvents(input: {
  readonly markdown: string;
  readonly route: InboxRoute;
  readonly now: Date;
  readonly run: JevRunner | null;
  readonly published: readonly EventSourceRecord[];
  readonly stats?: JevStats;
}): Promise<InboxExtraction> {
  const { markdown, route, now } = input;
  const read = await readPageEvents({
    markdown,
    feed: inboxFeed(route, markdown),
    now,
    run: input.run,
    stats: input.stats,
    concurrency: 4,
  });
  if (read.pending > 0) {
    return {
      candidates: null,
      note: `${read.pending} of ${read.blocks} dated parts of the email await an AI decision`,
    };
  }
  const today = localDate(now);
  const candidates: InboxCandidate[] = [];
  const dropped: string[] = [...read.result.rejected];
  for (const record of read.result.records) {
    const evidence = InboxEvidenceSchema.safeParse(
      read.result.evidence?.[record.id] ?? {},
    );
    if (
      !evidence.success ||
      !Object.values(evidence.data).every((quote) => isQuoted(quote, markdown))
    ) {
      dropped.push(`${record.name}: a field does not quote the email`);
      continue;
    }
    const hasLink = record.sourceUrl !== INBOX_BASE_URL;
    const draft = {
      ...record,
      feedId: null,
      sourceUrl: hasLink ? record.sourceUrl : null,
    };
    const possibleDuplicates = duplicatesOf(
      { ...record, feedId: null },
      input.published,
      today,
    );
    const needsReview = reviewReasons(
      hasLink,
      blockText(markdown, now, [evidence.data.name, evidence.data.date]),
    );
    if (possibleDuplicates.length > 0) {
      needsReview.push("duplicate");
    }
    candidates.push({
      id: record.id,
      record: draft,
      evidence: evidence.data,
      needsReview,
      possibleDuplicates,
      status: "pending",
      reviewedAt: null,
      reviewedBy: null,
      reviewReason: null,
    });
  }
  const note =
    candidates.length === 0
      ? `No upcoming events found${dropped.length ? `: ${dropped.slice(0, 3).join("; ")}` : ""}`
      : dropped.length > 0
        ? `${dropped.length} not used: ${dropped.slice(0, 3).join("; ")}`
        : null;
  return { candidates, note: note ? note.slice(0, 500) : null };
}
