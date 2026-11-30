// Waitlist rules: order, place, status, what an answer may say, and who was
// here first. Pure and client-safe; storage is in store.ts.

import {
  MAKING_LINK_MAX,
  MAKING_SENTENCE_MAX,
  ORGANIZATION_MAX,
  PUBLIC_COUNT_MIN,
  makingInputSchema,
  type AdminWaitlistRow,
  type Making,
  type MakingInput,
  type MyWaitlistView,
  type Prior,
  type WaitlistEntry,
  type WaitlistStatus,
} from "./contracts";

/**
 * When the waitlist opened, unless WAITLIST_OPENED_AT says otherwise (the
 * store reads it). Accounts made and early-access requests sent before this
 * go to the front of the line.
 */
export const DEFAULT_WAITLIST_OPENED_AT = "2026-11-18T05:00:00.000Z";

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * The room codes PROFILES_BETA_CODES lists (comma-separated), trimmed and
 * lowercased. Anyone holding one of them gets in without waiting.
 */
export function betaCodesFrom(raw: string | undefined): string[] {
  return (raw ?? "")
    .split(",")
    .map((code) => code.trim().toLowerCase())
    .filter(Boolean);
}

/** The listed code this input is, ignoring case and spaces at the ends, or null. */
export function matchBetaCode(
  input: string,
  codes: readonly string[],
): string | null {
  const typed = input.trim().toLowerCase();
  return codes.find((code) => code === typed) ?? null;
}

/** What `admittedBy` says for someone a code let in: `code:tuesday-1201`. */
export function codeAdmittedBy(code: string): string {
  return `code:${code}`;
}

export function statusOf(
  entry: Pick<WaitlistEntry, "admittedAt" | "removedAt">,
): WaitlistStatus {
  if (entry.removedAt !== null) {
    return "removed";
  }
  return entry.admittedAt !== null ? "admitted" : "waiting";
}

/**
 * Line order: people who were here before the waitlist opened first, by when
 * they first arrived; then everyone else by when they joined. The id breaks
 * a tie so the order never changes between reads.
 */
export function compareEntries(
  left: Pick<WaitlistEntry, "prior" | "joinedAt" | "id">,
  right: Pick<WaitlistEntry, "prior" | "joinedAt" | "id">,
): number {
  if (left.prior && !right.prior) {
    return -1;
  }
  if (!left.prior && right.prior) {
    return 1;
  }
  const first = left.prior?.since ?? left.joinedAt;
  const second = right.prior?.since ?? right.joinedAt;
  if (first !== second) {
    return first < second ? -1 : 1;
  }
  return left.id < right.id ? -1 : left.id > right.id ? 1 : 0;
}

/** The people still waiting, in order. Admitted and removed entries are not in the line. */
export function orderLine<T extends WaitlistEntry>(entries: readonly T[]): T[] {
  return entries
    .filter((entry) => statusOf(entry) === "waiting")
    .sort(compareEntries);
}

/** 1 is next. Null for anyone not waiting. */
export function placeOf(
  entry: WaitlistEntry,
  entries: readonly WaitlistEntry[],
): number | null {
  if (statusOf(entry) !== "waiting") {
    return null;
  }
  const index = orderLine(entries).findIndex((other) => other.id === entry.id);
  return index === -1 ? null : index + 1;
}

/** Every waiting entry's place, by id. */
export function placesById(
  entries: readonly WaitlistEntry[],
): Map<string, number> {
  return new Map(
    orderLine(entries).map((entry, index) => [entry.id, index + 1]),
  );
}

/** The public count: a real number of people waiting, shown only from PUBLIC_COUNT_MIN up. */
export function publicCount(waiting: number): number | null {
  return waiting >= PUBLIC_COUNT_MIN ? waiting : null;
}

/** A prior arrival counts only when it came before the waitlist opened. */
export function priorFrom(
  candidates: readonly (Prior | null)[],
  openedAt: string,
): Prior | null {
  const before = candidates
    .filter((candidate): candidate is Prior => candidate !== null)
    .filter((candidate) => isIsoTime(candidate.since))
    .filter((candidate) => candidate.since < openedAt)
    .sort((left, right) => (left.since < right.since ? -1 : 1));
  return before[0] ?? null;
}

function isIsoTime(value: string): boolean {
  return !Number.isNaN(Date.parse(value));
}

/** Any time string as a comparable ISO string, or null when it is not a time. */
export function toIso(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }
  const time = Date.parse(value);
  return Number.isNaN(time) ? null : new Date(time).toISOString();
}

export type MakingCheck =
  | { readonly ok: true; readonly making: Making }
  | { readonly ok: false; readonly error: string };

/**
 * Clean an answer to "What are you making?". A link, a sentence, or both; or
 * "Nothing yet. I want to start.", which cannot come with either. Empty text
 * counts as no answer. A link with no scheme gets https://; only http and
 * https links are kept.
 */
export function checkMaking(input: MakingInput): MakingCheck {
  const parsed = makingInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Check what you wrote and try again." };
  }
  const sentence = clean(parsed.data.sentence);
  const organization = clean(parsed.data.organization);
  const rawLink = clean(parsed.data.link);
  const link = rawLink === null ? null : normalizeLink(rawLink);
  if (rawLink !== null && link === null) {
    return {
      ok: false,
      error:
        "That link doesn't look like a web address. Check it and try again.",
    };
  }
  if (link !== null && link.length > MAKING_LINK_MAX) {
    return { ok: false, error: "That link is too long." };
  }
  if (sentence !== null && sentence.length > MAKING_SENTENCE_MAX) {
    return {
      ok: false,
      error: `Keep it to ${MAKING_SENTENCE_MAX} characters.`,
    };
  }
  if (organization !== null && organization.length > ORGANIZATION_MAX) {
    return {
      ok: false,
      error: `Keep the organization's name to ${ORGANIZATION_MAX} characters.`,
    };
  }
  if (parsed.data.startingFresh && (link !== null || sentence !== null)) {
    return {
      ok: false,
      error:
        "Tell us what you're making, or say you haven't started yet, but not both.",
    };
  }
  return {
    ok: true,
    making: {
      makingLink: link,
      makingSentence: sentence,
      startingFresh: parsed.data.startingFresh,
      organization,
    },
  };
}

function clean(value: string | null | undefined): string | null {
  const trimmed = value?.replace(/\s+/gu, " ").trim() ?? "";
  return trimmed ? trimmed : null;
}

/** An http(s) address with a dotted host, or null. */
export function normalizeLink(raw: string): string | null {
  const withScheme = /^[a-z][a-z\d+.-]*:/iu.test(raw) ? raw : `https://${raw}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return null;
  }
  if (!url.hostname.includes(".") || url.username || url.password) {
    return null;
  }
  return url.toString();
}

/** What the person sees of their own entry. */
export function myView(
  entry: WaitlistEntry,
  place: number | null,
): MyWaitlistView {
  return {
    status: statusOf(entry),
    place: statusOf(entry) === "waiting" ? place : null,
    joinedAt: entry.joinedAt,
    makingLink: entry.makingLink,
    makingSentence: entry.makingSentence,
    startingFresh: entry.startingFresh,
    organization: entry.organization,
    hasProject: entry.projectAt !== null,
    admittedAt: entry.admittedAt,
  };
}

/** One row of the owner's view. */
export function adminRow(
  entry: WaitlistEntry,
  place: number | null,
  listed: boolean,
): AdminWaitlistRow {
  return {
    id: entry.id,
    email: entry.email,
    uid: entry.uid,
    status: statusOf(entry),
    place: statusOf(entry) === "waiting" ? place : null,
    joinedAt: entry.joinedAt,
    source: entry.source,
    prior: entry.prior,
    makingLink: entry.makingLink,
    makingSentence: entry.makingSentence,
    startingFresh: entry.startingFresh,
    organization: entry.organization,
    hasProject: entry.projectAt !== null,
    projectAt: entry.projectAt,
    admittedAt: entry.admittedAt,
    admittedBy: entry.admittedBy,
    listed,
  };
}

/** A person who had an account before the waitlist opened. */
export interface PriorAccount {
  readonly uid: string;
  readonly email: string | null;
  readonly emailVerified: boolean;
  /** When the account was made. */
  readonly createdAt: string | null;
}

/** An early-access request (`earlyAccessRequests`). */
export interface PriorRequest {
  readonly email: string;
  readonly createdAt: string | null;
}

/** One entry the seed would write, before it has an id. */
export interface SeedPlan {
  readonly email: string;
  readonly uid: string | null;
  readonly source: "existing-account" | "early-access";
  readonly prior: Prior;
}

/**
 * The entries to write so that everyone who was here before the waitlist
 * opened is at the front: one per address, the account's uid when there is
 * one, and the earliest arrival. Unverified account addresses are left out
 * (nobody has proven they own them), as are addresses already let in by the
 * env lists (`skip`).
 */
export function planPriorEntries(
  accounts: readonly PriorAccount[],
  requests: readonly PriorRequest[],
  openedAt: string,
  skip: (email: string) => boolean = () => false,
): SeedPlan[] {
  const byEmail = new Map<string, SeedPlan>();
  const offer = (plan: SeedPlan) => {
    const existing = byEmail.get(plan.email);
    if (!existing) {
      byEmail.set(plan.email, plan);
      return;
    }
    const earlier = plan.prior.since < existing.prior.since ? plan : existing;
    byEmail.set(plan.email, { ...earlier, uid: existing.uid ?? plan.uid });
  };
  for (const account of accounts) {
    const since = toIso(account.createdAt);
    if (
      !account.email ||
      !account.emailVerified ||
      !since ||
      since >= openedAt
    ) {
      continue;
    }
    offer({
      email: normalizeEmail(account.email),
      uid: account.uid,
      source: "existing-account",
      prior: { kind: "account", since },
    });
  }
  for (const request of requests) {
    const since = toIso(request.createdAt);
    if (!request.email.includes("@") || !since || since >= openedAt) {
      continue;
    }
    offer({
      email: normalizeEmail(request.email),
      uid: null,
      source: "early-access",
      prior: { kind: "early-access", since },
    });
  }
  return [...byEmail.values()]
    .filter((plan) => !skip(plan.email))
    .sort((left, right) => (left.prior.since < right.prior.since ? -1 : 1));
}
