// Reuse events/pageEvents.ts so every drafted field is parsed from quoted text
// of the email or the shared page. Flag uncertain publicness and possible
// duplicates for admin review; extraction never grants permission to publish.

import {
  InboxEvidenceSchema,
  type InboxCandidate,
  type InboxMessage,
  type InboxRoute,
  type NeedsReviewReason,
} from "./contracts";
import { readFindFacts } from "./findFacts";
import { INBOX_BASE_URL, linkedHosts } from "./text";

import { eventCandidatePairs } from "@/events/dedupe";
import type { EventFeed } from "@/events/feeds";
import { pageBlocks } from "@/events/pageBlocks";
import { readPageEvents } from "@/events/pageEvents";
import type { EventSourceRecord } from "@/events/schema";
import { isQuoted } from "@/services/groundedExtraction";
import type { JevRunner, JevStats } from "@/services/jev";
import { todayIso as localDate } from "@/time/buffaloDate";

/** Name used for a tip or a shared page until the reviewer names the host. */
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
  if (route.kind === "find") {
    // The page is its own source, and may only point to itself or its site.
    return {
      id: "inbox-finds",
      organization: name,
      format: "page",
      url: route.url,
      relevance: "all",
      allowedHosts: [new URL(route.url).hostname],
      scope: "wny-or-online",
      defaults: { eventFamily: name, type: "", audience: "" },
    };
  }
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
  const source = route.kind === "find" ? "page" : "email";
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
      note: `${read.pending} of ${read.blocks} dated parts of the ${source} await an AI decision`,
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
      dropped.push(`${record.name}: a field does not quote the ${source}`);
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

export interface InboxReader {
  /** Null without TYPESAFE_API_KEY: messages wait as pending extraction. */
  readonly jev: JevRunner | null;
  readonly published: () =>
    | readonly EventSourceRecord[]
    | Promise<readonly EventSourceRecord[]>;
}

export async function extractMessage(
  message: InboxMessage,
  dependencies: InboxReader,
  now: Date,
): Promise<InboxMessage> {
  if (message.content === null) {
    return {
      ...message,
      extractionNote: "The content was purged; nothing to read.",
      updatedAt: now.toISOString(),
    };
  }
  try {
    if (message.route.kind === "find" && message.route.find !== "event") {
      const facts = await readFindFacts({
        find: message.route.find,
        markdown: message.content,
        run: dependencies.jev,
      });
      const updatedAt = now.toISOString();
      if (facts === null) {
        return {
          ...message,
          extractionNote: "The page awaits an AI decision",
          updatedAt,
        };
      }
      return {
        ...message,
        status: "in_review",
        facts,
        extractionNote:
          facts.length === 0
            ? "Nothing on the page answered what we look for."
            : null,
        updatedAt,
      };
    }
    const extraction = await extractInboxEvents({
      markdown: message.content,
      route: message.route,
      now,
      run: dependencies.jev,
      published: await dependencies.published(),
    });
    if (extraction.candidates === null) {
      return {
        ...message,
        status: "pending_extraction",
        extractionNote: extraction.note,
        updatedAt: now.toISOString(),
      };
    }
    return {
      ...message,
      status: "in_review",
      candidates: extraction.candidates,
      extractionNote: extraction.note,
      updatedAt: now.toISOString(),
    };
  } catch (error) {
    return {
      ...message,
      status: "pending_extraction",
      extractionNote:
        `Extraction failed: ${error instanceof Error ? error.message : String(error)}`.slice(
          0,
          500,
        ),
      updatedAt: now.toISOString(),
    };
  }
}

export function applyExtraction(
  current: InboxMessage,
  original: InboxMessage,
  extracted: InboxMessage,
): InboxMessage {
  if (
    current.status !== "pending_extraction" ||
    current.updatedAt !== original.updatedAt
  ) {
    return current;
  }
  const read: InboxMessage = {
    ...current,
    status: extracted.status,
    candidates: extracted.candidates,
    extractionNote: extracted.extractionNote,
    updatedAt: extracted.updatedAt,
  };
  // Only a find has facts, and Firestore refuses an undefined field.
  return extracted.facts ? { ...read, facts: extracted.facts } : read;
}
