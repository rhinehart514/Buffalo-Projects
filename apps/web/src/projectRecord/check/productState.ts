// Product state: where a project stands, read from evidence the system
// already holds and never typed. One of five steps, each naming its proof.
// Pure and client-safe: every record and the clock come in as arguments.
//
//   Idea      no repo and no address: only a name
//   Building  a repo (commits in the last 30 days when it has them), or an address that has not answered
//   Live      an address that answered the nightly site check, or a production deploy
//   Used      other people opened it, answered about it, or a users result says visitors came (30 days)
//   Paid      a revenue result above zero (90 days)
//
// The state is the highest step the evidence holds. "Quiet" is not a step: it
// is a modifier for a project nothing has moved on in 30 days.

import {
  highestStage,
  pageAnswer,
  recordStageSchema,
  STAGE_WORD,
  type RecordStage,
  type StoredCheck,
} from "@buffalo/schema";

import { REVENUE_CHECK_KEYS, USERS_CHECK_KEYS } from "./productStateKeys";

import { counted } from "@/lib/counted";
import { displayHost } from "@/lib/displayHost";
import { timeAgo } from "@/time/ago";
import { DAY_MS } from "@/time/duration";

/** How far back opens, answers and visitors count. */
export const USED_DAYS = 30;
/** How far back revenue counts. */
export const PAID_DAYS = 90;
/** How far back an address check counts commits and movement. */
export const CHECK_DAYS = 30;

const STAGES = recordStageSchema.options;

/** What would prove a step, in words that finish "Live next: ...". */
const NEEDS: Record<RecordStage, string> = {
  idea: "a name",
  building: "a repo with commits, an address, or a photo of it",
  live: "a working link to it",
  used: "someone opening it, or a visitor count",
  paid: "revenue from a connection",
};

export interface ProductStateInput {
  readonly nowMs: number;
  /** True when it is a repository, not a name or an address. */
  readonly hasRepo: boolean;
  readonly address: string | null;
  /** True when the owner put up their own picture of it: proof it exists. */
  readonly ownPicture?: boolean;
  /** The HTTP status the last site check got; null when it got none. */
  readonly siteStatus: number | null;
  /** The instant of that check; null when the source does not say. */
  readonly siteCheckedAt: string | null;
  /** The last deploy GitHub reported. */
  readonly deploy: {
    readonly environment: string;
    readonly state: string;
    readonly at: string;
  } | null;
  readonly commits30d: number;
  readonly lastCommitAt: string | null;
  /** When the project last changed hands: pushed, or first named. */
  readonly pushedAt: string | null;
  /** Instants other people opened what was shared. */
  readonly opens: readonly string[];
  /** Instants other people answered or asked about it. */
  readonly answers: readonly string[];
  /** Every result posted for this project. */
  readonly checks: readonly StoredCheck[];
}

export interface ProductStep {
  readonly stage: RecordStage;
  readonly word: string;
  /** True for this step and every step before it. */
  readonly reached: boolean;
  /** What would prove it, for the step not yet reached. */
  readonly needs: string;
}

export interface ProductState {
  readonly stage: RecordStage;
  readonly word: string;
  /** What the evidence says, after the word: "answered 6 h ago". */
  readonly proof: string;
  /** The word and its proof: "Live · answered 6 h ago". */
  readonly line: string;
  /** Nothing has moved in 30 days. */
  readonly quiet: boolean;
  /** The five steps, reached ones first. */
  readonly path: readonly ProductStep[];
  /** The step after this one and what proves it; null once Paid. */
  readonly next: {
    readonly stage: RecordStage;
    readonly word: string;
    readonly needs: string;
    /** "Live next: a working link to it" */
    readonly line: string;
  } | null;
  /** The last time anything moved; null when nothing ever did. */
  readonly lastAt: string | null;
  /** "3 d ago", or "nothing yet". */
  readonly last: string;
}

function within(iso: string, nowMs: number, days: number): boolean {
  const at = Date.parse(iso);
  return Number.isFinite(at) && at <= nowMs && nowMs - at < days * DAY_MS;
}

/** The result's own words for what happened: its verdict, else its number. */
function said(check: StoredCheck): string {
  if (check.verdict.trim()) {
    return check.verdict.trim();
  }
  return check.measure
    ? `${check.measure.value}${check.measure.unit ? ` ${check.measure.unit}` : ""}`
    : "";
}

/**
 * "Stripe, 3 charges this month": where it came from, then what it said. A
 * connection's key names its provider ("stripe-revenue"); any other key falls
 * back to the result's label.
 */
function sourced(check: StoredCheck, fallback: string): string {
  const provider = check.analysis.includes("-")
    ? check.analysis.split("-")[0]!
    : "";
  const source = provider
    ? `${provider.charAt(0).toUpperCase()}${provider.slice(1)}`
    : (check.label ?? fallback).trim();
  const words = said(check);
  return words ? `${source}, ${words}` : source;
}

/** The latest result under these keys with a number above zero inside the window. */
function counting(
  checks: readonly StoredCheck[],
  keys: readonly string[],
  nowMs: number,
  days: number,
): StoredCheck | null {
  let latest: StoredCheck | null = null;
  for (const check of checks) {
    if (
      keys.includes(check.analysis) &&
      (check.measure?.value ?? 0) > 0 &&
      within(check.runAt, nowMs, days) &&
      (!latest || check.runAt.localeCompare(latest.runAt) > 0)
    ) {
      latest = check;
    }
  }
  return latest;
}

function answered(input: ProductStateInput): string | null {
  const page = pageAnswer(input.siteStatus);
  if (input.address && page === "answers") {
    return input.siteCheckedAt
      ? `answered ${timeAgo(input.siteCheckedAt, input.nowMs, "short")}`
      : "answered the last check";
  }
  if (input.address && page === "wall") {
    return `listed at ${displayHost(input.address) ?? input.address}, behind a wall`;
  }
  const { deploy } = input;
  if (
    deploy &&
    /^production$/i.test(deploy.environment) &&
    /success/i.test(deploy.state)
  ) {
    return `production deploy ${timeAgo(deploy.at, input.nowMs, "short")}`;
  }
  return null;
}

function usedProof(input: ProductStateInput): string | null {
  const { nowMs } = input;
  const visitors = counting(input.checks, USERS_CHECK_KEYS, nowMs, USED_DAYS);
  const opens = input.opens.filter((at) => within(at, nowMs, USED_DAYS));
  const answers = input.answers.filter((at) => within(at, nowMs, USED_DAYS));
  const people = [
    opens.length > 0 ? counted(opens.length, "open", "opens") : null,
    answers.length > 0 ? counted(answers.length, "answer", "answers") : null,
  ].filter((part): part is string => part !== null);
  const parts = [
    people.length > 0 ? `${people.join(", ")} this month` : null,
    visitors ? sourced(visitors, "Visitors") : null,
  ].filter((part): part is string => part !== null);
  return parts.length > 0 ? parts.join(" · ") : null;
}

function buildingProof(input: ProductStateInput): string | null {
  if (input.hasRepo) {
    if (input.commits30d > 0) {
      return `${counted(input.commits30d, "commit", "commits")} in 30 days`;
    }
    return input.lastCommitAt
      ? `last commit ${timeAgo(input.lastCommitAt, input.nowMs, "short")}`
      : "a repo, no commits read yet";
  }
  if (input.address) {
    return input.siteCheckedAt
      ? "an address that isn’t answering"
      : "an address, not checked yet";
  }
  if (input.ownPicture) {
    return "a photo of it, no address yet";
  }
  return null;
}

/**
 * The last instant anything moved: a push, a commit, a deploy, an open, an
 * answer, a result. A site check running is not movement.
 */
function lastMoved(input: ProductStateInput): string | null {
  const instants = [
    input.pushedAt,
    input.lastCommitAt,
    input.deploy?.at ?? null,
    ...input.opens,
    ...input.answers,
    ...input.checks.map((check) => check.runAt),
  ].filter(
    (at): at is string => Boolean(at) && Number.isFinite(Date.parse(at!)),
  );
  let latest: string | null = null;
  for (const at of instants) {
    if (latest === null || at > latest) {
      latest = at;
    }
  }
  return latest;
}

/**
 * Where a project stands, from what is known about it. Each step needs its
 * own proof: a state is never a typed word.
 */
export function productState(input: ProductStateInput): ProductState {
  const { nowMs } = input;
  const revenue = counting(input.checks, REVENUE_CHECK_KEYS, nowMs, PAID_DAYS);
  const { stage, proof } = highestStage(
    {
      paid: revenue ? sourced(revenue, "Revenue") : null,
      used: usedProof(input),
      live: answered(input),
      building: buildingProof(input),
    },
    "no repo, address or photo yet",
  );

  const at = STAGES.indexOf(stage);
  const path = STAGES.map(
    (step, index): ProductStep => ({
      stage: step,
      word: STAGE_WORD[step],
      reached: index <= at,
      needs: NEEDS[step],
    }),
  );
  const after = STAGES[at + 1];
  const lastAt = lastMoved(input);
  return {
    stage,
    word: STAGE_WORD[stage],
    proof,
    line: `${STAGE_WORD[stage]} · ${proof}`,
    quiet: !lastAt || !within(lastAt, nowMs, CHECK_DAYS),
    path,
    next: after
      ? {
          stage: after,
          word: STAGE_WORD[after],
          needs: NEEDS[after],
          line: `${STAGE_WORD[after]} next: ${NEEDS[after]}`,
        }
      : null,
    lastAt,
    last: lastAt ? timeAgo(lastAt, nowMs, "short") : "nothing yet",
  };
}
