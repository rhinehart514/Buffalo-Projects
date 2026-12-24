import {
  PROJECT_HEADINGS,
  type CompanyFactKey,
  type ProjectHeading,
} from "@buffalo/schema";

import { fundingProgramPath, listOpenFunding } from "./catalog";
import {
  FUNDING_KINDS,
  type FundingKind,
  type FundingProgram,
} from "./contracts";
import { fundingDaysLeft, MONEY } from "./display";
import {
  type FundingAnswers,
  type FundingFit,
  fundingFit,
  type FundingFitState,
} from "./fit";
import { missingFor } from "./projectPacket";

/*
 * The route: where a builder says a project is going (its heading), and the
 * open programs on the way there, from the catalog's own quotes. The builder
 * picks the heading; nothing here suggests one, ranks people or says
 * "eligible": a program's stated rules are met, to check, unknown or not met. Amounts
 * are only what the organizer's award quote states, added up per kind so a
 * loan ceiling never reads as grant money.
 */

/** Where a project can be going. Hires and Get hired open next. */
export const HEADINGS = PROJECT_HEADINGS;
export type Heading = ProjectHeading;

export const HEADING_WORDS: Readonly<
  Record<Heading, { readonly name: string; readonly line: string }>
> = {
  money: {
    name: "Funding",
    line: "Grants, loans or investment open in Buffalo and WNY",
  },
  programs: {
    name: "Programs",
    line: "Accelerators, incubators and programs for builders",
  },
  hires: { name: "Hires", line: "People to build it with" },
  hired: { name: "Get hired", line: "Work that wants what you built" },
};

/** Headings with a route today; the rest are shown as next, never faked. */
export const LIVE_HEADINGS: readonly Heading[] = ["money", "programs"];

/** What a route can cover: money, programs, or both (Funding, 12/15). */
export type RouteCover = "money" | "programs" | "all";

const KINDS: Readonly<Record<RouteCover, readonly FundingKind[]>> = {
  money: ["grant", "competition", "investment", "loan"],
  programs: ["accelerator", "incubator", "program"],
  all: FUNDING_KINDS,
};

/** How a stated amount is added up: never grant money and loan ceilings together. */
export type MoneyKind = "grants" | "investment" | "loans" | "programs";

export function moneyKind(kind: FundingKind): MoneyKind {
  return kind === "grant" || kind === "competition"
    ? "grants"
    : kind === "investment"
      ? "investment"
      : kind === "loan"
        ? "loans"
        : "programs";
}

const MONEY_RE = new RegExp(MONEY, "giu");
/** An amount the page offers only as a possibility is not stated award money. */
const ONLY_A_CHANCE = /\b(?:chance|follow-on|potential(?:ly)?)\b[^$]{0,40}$/iu;

function dollars(text: string): number {
  const match = /^\$([\d,]+(?:\.\d+)?)\s?(K|M|million|billion)?$/iu.exec(
    text.trim(),
  );
  if (!match?.[1]) {
    return 0;
  }
  const base = Number(match[1].replace(/,/gu, ""));
  const unit = match[2]?.toLowerCase();
  return Math.round(
    base *
      (unit === "k"
        ? 1_000
        : unit === "m" || unit === "million"
          ? 1_000_000
          : unit === "billion"
            ? 1_000_000_000
            : 1),
  );
}

export interface StatedAward {
  /** The largest amount the quote states, in dollars. */
  readonly amount: number;
  /** That amount as the page writes it: "$100K". */
  readonly said: string;
  /** The organizer's own words it was read from. */
  readonly quote: string;
}

/**
 * The most a program's own award quote states, or null when it names no
 * amount. An amount offered only as a chance ("a chance to receive $1
 * million in follow-on funding") is left out.
 */
export function statedAward(program: FundingProgram): StatedAward | null {
  const quote = program.facts.find((fact) => fact.field === "award")?.quote;
  if (!quote) {
    return null;
  }
  let best: StatedAward | null = null;
  for (const match of quote.matchAll(MONEY_RE)) {
    const before = quote.slice(0, match.index);
    if (ONLY_A_CHANCE.test(before)) {
      continue;
    }
    const amount = dollars(match[0]);
    if (amount > (best?.amount ?? 0)) {
      best = { amount, said: match[0].trim(), quote };
    }
  }
  return best;
}

export interface RouteStop {
  readonly id: string;
  readonly name: string;
  readonly organizer: string;
  readonly kind: FundingKind;
  readonly fit: FundingFitState;
  /** Days to its own deadline; null when it is rolling or opens later. */
  readonly daysLeft: number | null;
  readonly deadline: string | null;
  readonly award: StatedAward | null;
  readonly path: string;
  readonly sourceUrl: string;
  /** Each stated rule, met or not or unanswered, with its quote. */
  readonly checks: FundingFit["checks"];
  /** What its page also says, for the person to judge, with its quote. */
  readonly notes: FundingFit["notes"];
}

export interface RouteTotal {
  readonly kind: MoneyKind;
  readonly amount: number;
  /** Programs of this kind whose stated rules are met. */
  readonly programs: number;
}

export interface RouteNextFact {
  readonly key: CompanyFactKey;
  readonly question: string;
  /** Open programs on this route whose stated rules this one answer decides. */
  readonly decides: number;
}

export interface FundingRoute {
  readonly heading: RouteCover;
  /** Programs whose stated rules this project meets today. */
  readonly meets: readonly RouteStop[];
  /** Programs whose page says something the person has to judge first; never met. */
  readonly check: readonly RouteStop[];
  /** Programs with a stated rule still unanswered. */
  readonly open: readonly RouteStop[];
  /** Programs a stated rule rules out; counted, never listed first. */
  readonly ruledOut: number;
  readonly totals: readonly RouteTotal[];
  /** The soonest dated deadline among every program not ruled out. */
  readonly next: RouteStop | null;
  /** The one answer that decides the most programs still open to check. */
  readonly nextFact: RouteNextFact | null;
  /** Every program on this heading open in the catalog today. */
  readonly catalog: number;
}

function stopOf(
  program: FundingProgram,
  fit: FundingFit,
  today: string,
): RouteStop {
  return {
    id: program.id,
    name: program.name,
    organizer: program.organizer.name,
    kind: program.kind,
    fit: fit.state,
    daysLeft: fundingDaysLeft(program, today),
    deadline: program.deadline,
    award: statedAward(program),
    path: fundingProgramPath(program.id),
    sourceUrl: program.sourceUrl,
    checks: fit.checks,
    notes: fit.notes,
  };
}

/** Dated deadlines first, soonest first; rolling ones after, by name. */
function byDeadline(a: RouteStop, b: RouteStop): number {
  if (a.daysLeft !== null && b.daysLeft !== null) {
    return a.daysLeft - b.daysLeft;
  }
  if (a.daysLeft !== null) {
    return -1;
  }
  if (b.daysLeft !== null) {
    return 1;
  }
  return a.name.localeCompare(b.name);
}

const TOTAL_ORDER: readonly MoneyKind[] = [
  "grants",
  "investment",
  "loans",
  "programs",
];

/** The route for a live heading, from these answers, on this day. */
export function fundingRoute(
  heading: RouteCover,
  answers: FundingAnswers,
  today: string,
  programs?: readonly FundingProgram[],
): FundingRoute {
  const onHeading = listOpenFunding(today, programs).filter((program) =>
    KINDS[heading].includes(program.kind),
  );
  const fitted = onHeading.map((program) => ({
    program,
    fit: fundingFit(program, answers),
  }));
  const stops = fitted.map(({ program, fit }) => stopOf(program, fit, today));
  const meets = stops.filter((s) => s.fit === "open").sort(byDeadline);
  const check = stops.filter((s) => s.fit === "check").sort(byDeadline);
  const open = stops.filter((s) => s.fit === "unknown").sort(byDeadline);
  const totals = TOTAL_ORDER.flatMap((kind) => {
    const of = meets.filter((s) => moneyKind(s.kind) === kind);
    return of.length
      ? [
          {
            kind,
            amount: of.reduce((n, s) => n + (s.award?.amount ?? 0), 0),
            programs: of.length,
          },
        ]
      : [];
  });
  const missing = missingFor(
    fitted.filter(({ fit }) => fit.state === "unknown").map((f) => f.program),
    answers,
  ).sort((a, b) => b.programs.length - a.programs.length);
  const first = missing[0];
  return {
    heading,
    meets,
    check,
    open,
    ruledOut: stops.filter((s) => s.fit === "not-for-you").length,
    totals,
    next:
      [...meets, ...check, ...open]
        .sort(byDeadline)
        .find((s) => s.daysLeft !== null) ?? null,
    nextFact: first
      ? {
          key: first.key,
          question: first.question,
          decides: first.programs.length,
        }
      : null,
    catalog: stops.length,
  };
}
