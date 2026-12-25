// A public page someone's agent shares becomes one message in the inbox review
// queue. We open the page ourselves; what the agent says about it is a note for
// the reviewer. Nothing here publishes.

import { createHash } from "node:crypto";

import {
  contentExpiresAt,
  findSiteKey,
  MAX_FIND_NOTE_CHARS,
  type FindKind,
  type InboxMessage,
} from "./contracts";
import { applyExtraction, extractMessage, type InboxReader } from "./extract";
import type { FindPage, FindPageRefusal } from "./findPage";
import type { InboxStore } from "./store";
import { redact } from "./text";

import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
import { staysOut } from "@/listings/optOut";
import { normalizeAddress } from "@/projectRecord/check/linkAddress";

/** The page is already queued by then; an admin can press read later. */
const EXTRACTION_BUDGET_MS = 8_000;
const MAX_LISTINGS = 5;
/** One page can be shared again after each review expires, this many times. */
const MAX_ROUNDS = 20;

/** Something we list, and the pages it cites. */
export interface ListedPage {
  readonly name: string;
  readonly url: string;
  readonly sources: readonly (string | null)[];
}

export interface FindInput {
  readonly url: string;
  readonly kind: FindKind;
  readonly note?: string;
}

export interface FindDependencies extends InboxReader {
  readonly store: Pick<InboxStore, "get" | "create" | "update" | "isOptedOut">;
  readonly readPage: (address: URL) => Promise<FindPage>;
  /** What we list of this kind today. */
  readonly listed: (kind: FindKind) => Promise<readonly ListedPage[]>;
  /** Every caller together, spent only when a page is about to be opened. */
  readonly limitAll: () => Promise<Response | null>;
  readonly now: () => Date;
}

export const FIND_STATUSES = [
  "already_listed",
  "queued",
  "already_queued",
  "already_checked",
  "refused",
] as const;

export interface FindAnswer {
  /** "busy" is a failure to try again, not an answer about the page. */
  readonly status: (typeof FIND_STATUSES)[number] | "busy";
  /** One line the agent can pass on as it is. */
  readonly message: string;
  readonly listings: readonly { readonly name: string; readonly url: string }[];
}

const answer = (
  status: FindAnswer["status"],
  message: string,
  listings: FindAnswer["listings"] = [],
): FindAnswer => ({ status, message, listings });

const REFUSALS: Record<FindPageRefusal, string> = {
  "not-public":
    "Not queued: that link isn't a public https page. Share the page anyone can open.",
  robots:
    "Not queued: that site asks automated readers not to open this page, so we didn't.",
  unreadable: "Not queued: we couldn't open that page. Check the link.",
  "not-a-page":
    "Not queued: that link opens a file, not a web page. Share the page that links to it.",
};
const LEFT_OUT = "Not queued: Buffalo Projects doesn't list pages from here.";
const ALREADY_QUEUED =
  "Someone already shared this page. It's waiting for a person to check it.";

/** The same page however it was written: www, a last slash, parameter order. */
export function pageKey(url: string): string {
  const { hostname, pathname, searchParams } = new URL(url);
  const query = new URLSearchParams(searchParams);
  query.sort();
  return `${hostname.replace(/^www\./, "")}${pathname.replace(/\/+$/, "")}?${query}`;
}

function samePage(left: string, right: string | null): boolean {
  const other = right ? normalizeAddress(right) : null;
  return other !== null && pageKey(left) === pageKey(other.toString());
}

function isOurs(url: URL): boolean {
  const own = new URL(PUBLIC_SITE_URL).hostname;
  return url.hostname === own || url.hostname.endsWith(`.${own}`);
}

/** The title, and each part of "Job fair | Example Company". */
function namesIn(title: string): string[] {
  return [title, ...title.split(/\s+[|–—·:-]\s+|:\s+/)]
    .map((part) => part.trim())
    .filter(Boolean);
}

const findId = (key: string) =>
  createHash("sha256").update(`find:${key}`).digest("hex");

type Earlier =
  | { readonly open: true; readonly id: string }
  | { readonly open: false; readonly answer: FindAnswer };

/**
 * What happened to this page before. A reviewed page may be shared again once
 * its review is old, under a new id, so the first review stays on record.
 */
async function earlierFind(
  kind: FindKind,
  url: string,
  { store, now }: FindDependencies,
): Promise<Earlier> {
  let id = findId(`${kind}:${pageKey(url)}`);
  for (let round = 0; round < MAX_ROUNDS; round += 1) {
    const earlier = await store.get(id);
    if (!earlier) {
      return { open: true, id };
    }
    if (earlier.status !== "closed") {
      return { open: false, answer: answer("already_queued", ALREADY_QUEUED) };
    }
    if (earlier.contentExpiresAt > now().toISOString()) {
      break;
    }
    id = findId(`${id}:${earlier.receivedAt}`);
  }
  return {
    open: false,
    answer: answer(
      "already_checked",
      "Someone shared this page before, and a person has already checked it.",
    ),
  };
}

/** Why this address needs no review, or the id its review would take. */
async function checkAddress(
  kind: FindKind,
  address: URL,
  listed: readonly ListedPage[],
  dependencies: FindDependencies,
): Promise<Earlier> {
  if (isOurs(address)) {
    return {
      open: false,
      answer: answer(
        "refused",
        "Not queued: that is already a Buffalo Projects page.",
      ),
    };
  }
  const url = address.toString();
  if (await dependencies.store.isOptedOut(findSiteKey(url))) {
    return { open: false, answer: answer("refused", LEFT_OUT) };
  }
  const listings = listed
    .filter(({ sources }) => sources.some((source) => samePage(url, source)))
    .slice(0, MAX_LISTINGS)
    .map(({ name, url: link }) => ({ name, url: link }));
  if (listings.length > 0) {
    return {
      open: false,
      answer: answer(
        "already_listed",
        `We already list this: ${listings.map((item) => `${item.name} (${item.url})`).join(", ")}.`,
        listings,
      ),
    };
  }
  return earlierFind(kind, url, dependencies);
}

function newFind(
  id: string,
  input: FindInput,
  page: Extract<FindPage, { ok: true }>,
  url: string,
  canRead: boolean,
  now: Date,
): InboxMessage {
  const at = now.toISOString();
  const note = redact((input.note ?? "").replace(/\s+/g, " ").trim()).slice(
    0,
    MAX_FIND_NOTE_CHARS,
  );
  return {
    id,
    resendEmailId: `find:${id}`,
    route: { kind: "find", find: input.kind, url, note: note || null },
    subject: page.title,
    senderDomain: null,
    authentication: null,
    attachmentCount: 0,
    status: canRead ? "pending_extraction" : "in_review",
    extractionNote: canRead
      ? null
      : "The page wasn't read: only its title was kept.",
    content: canRead ? `# ${page.title}\n\n${page.markdown}` : null,
    contentExpiresAt: contentExpiresAt(now),
    candidates: [],
    receivedAt: at,
    updatedAt: at,
  };
}

/**
 * Reads the page before the answer goes out, because nothing runs after it on
 * App Hosting. Out of time or failed, the find stays queued unread.
 */
async function readWithinBudget(
  message: InboxMessage,
  dependencies: FindDependencies,
): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const outOfTime = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), EXTRACTION_BUDGET_MS);
  });
  try {
    const extracted = await Promise.race([
      extractMessage(message, dependencies, dependencies.now()),
      outOfTime,
    ]);
    if (extracted) {
      await dependencies.store.update(message.id, (current) =>
        applyExtraction(current, message, extracted),
      );
    }
  } catch {
    // It is queued; an admin reads it from the queue.
  } finally {
    clearTimeout(timer);
  }
}

/** Queues a shared page for a person to check, or says why not. */
export async function shareFind(
  input: FindInput,
  dependencies: FindDependencies,
): Promise<FindAnswer> {
  // http is refused, not upgraded: the page named is the page we open.
  const address = /^\s*http:/i.test(input.url)
    ? null
    : normalizeAddress(input.url);
  if (!address) {
    return answer("refused", REFUSALS["not-public"]);
  }
  const listed = await dependencies.listed(input.kind);
  const asked = await checkAddress(input.kind, address, listed, dependencies);
  if (!asked.open) {
    return asked.answer;
  }
  const limited = await dependencies.limitAll();
  if (limited) {
    return answer(
      "busy",
      limited.status === 429
        ? "Buffalo Projects has taken all the pages it can check today. Try again tomorrow."
        : "Sharing pages is temporarily unavailable. Try again later.",
    );
  }
  const page = await dependencies.readPage(address);
  if (!page.ok) {
    return answer("refused", REFUSALS[page.reason]);
  }
  const landed = normalizeAddress(page.url) ?? address;
  const checked = await checkAddress(input.kind, landed, listed, dependencies);
  if (!checked.open) {
    return checked.answer;
  }
  if (
    namesIn(page.title).some((name) =>
      staysOut({ title: name, organization: name }),
    )
  ) {
    return answer("refused", LEFT_OUT);
  }
  const message = newFind(
    checked.id,
    input,
    page,
    landed.toString(),
    dependencies.jev !== null,
    dependencies.now(),
  );
  if (!(await dependencies.store.create(message))) {
    return answer("already_queued", ALREADY_QUEUED);
  }
  if (dependencies.jev) {
    await readWithinBudget(message, dependencies);
  }
  return answer(
    "queued",
    "Queued for a person to check. If it's published, everyone will be able to find it on Buffalo Projects.",
  );
}
