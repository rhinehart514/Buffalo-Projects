import { fundingAgentPrompt } from "./agentPrompt";
import type { FundingCounts } from "./catalog";
import type { FundingProgram } from "./contracts";

import { formatBuffaloDate } from "@/time/buffaloDate";

/** The organizer's own site, said as a host: "43north.org". */
export function sourceHost(url: string): string {
  return new URL(url).hostname.replace(/^www\./u, "");
}

/** What it awards, in our restatement of its quote; null when the page doesn't say. */
export function fundingAward(program: FundingProgram): string | null {
  return program.facts.find((fact) => fact.field === "award")?.text ?? null;
}

/** When to apply, said short: "Dec 15", "Rolling", "Opens Jan 15". */
export function fundingWhen(program: FundingProgram): string {
  const short = { month: "short", year: undefined } as const;
  if (program.status === "rolling") {
    return "Rolling";
  }
  if (program.status === "upcoming") {
    return program.opensAt
      ? `Opens ${formatBuffaloDate(program.opensAt, short)}`
      : "Opening soon";
  }
  return formatBuffaloDate(program.deadline ?? "", short);
}

/**
 * When to apply, said as the list says it: a deadline as the days left
 * ("27 days", "1 day", "Today"), else "Rolling" or "Opens Jan 15".
 */
export function fundingWhenCounted(
  program: FundingProgram,
  today: string,
): string {
  const days = fundingDaysLeft(program, today);
  if (days === null) {
    return fundingWhen(program);
  }
  return days === 0 ? "Today" : `${days} ${days === 1 ? "day" : "days"}`;
}

/** A deadline within fourteen days of today. */
export function fundingDueSoon(
  program: FundingProgram,
  today: string,
): boolean {
  if (program.status !== "deadline" || !program.deadline) {
    return false;
  }
  const days =
    (Date.parse(`${program.deadline}T12:00:00Z`) -
      Date.parse(`${today}T12:00:00Z`)) /
    86_400_000;
  return days >= 0 && days <= 14;
}

/** What the action row needs for one program. */
export function fundingActionProps(program: FundingProgram) {
  const apply = program.applyUrl ?? program.sourceUrl;
  const dated = program.status !== "rolling";
  return {
    applyUrl: apply,
    applyHost: sourceHost(apply),
    calendarHref: dated
      ? `/funding/${encodeURIComponent(program.id)}/calendar.ics`
      : null,
    calendarLabel:
      program.status === "upcoming"
        ? "Remind me when it opens"
        : "Add the deadline to my calendar",
    agentPrompt: fundingAgentPrompt(program),
  };
}

/**
 * Whole days from today to the program's own deadline, both read as
 * calendar days in Buffalo; null when it has no future deadline.
 */
export function fundingDaysLeft(
  program: FundingProgram,
  today: string,
): number | null {
  if (program.status !== "deadline" || !program.deadline) {
    return null;
  }
  const days = Math.round(
    (Date.parse(`${program.deadline}T12:00:00Z`) -
      Date.parse(`${today}T12:00:00Z`)) /
      86_400_000,
  );
  return days >= 0 ? days : null;
}

/** A dollar amount as an organizer writes it: "$100K", "$3,000,000", "$1 million". */
export const MONEY = String.raw`\$\d+(?:,\d{3})*(?:\.\d+)?(?:\s?(?:K|M|million|billion)\b)?`;
const AMOUNT = new RegExp(
  String.raw`(?:(up to|maximum|max\.?|not exceed|typically)\s+)?(${MONEY})(?:\s+(?:to|up to|-|–)\s+(${MONEY}))?(\s+or less)?`,
  "iu",
);

/** An amount as written ("$100K", "$1 million", "$3,000,000") in dollars; 0 when unread. */
export function dollarsIn(text: string): number {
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

/** Millions and billions to one decimal, and none when it is whole. */
function scaled(amount: number, unit: number): string {
  return String(Number((amount / unit).toFixed(1)));
}

/**
 * Money said one way everywhere: "$20,000", "$287,500", "$1 million",
 * "$311.3 million", "$1.2 billion". Never "$20K" or "$1M".
 */
export function formatDollars(amount: number): string {
  if (amount >= 1_000_000_000) {
    return `$${scaled(amount, 1_000_000_000)} billion`;
  }
  if (amount >= 1_000_000) {
    return `$${scaled(amount, 1_000_000)} million`;
  }
  return `$${Math.round(amount).toLocaleString("en-US")}`;
}

/** An amount the page wrote, said our way; as written when it can't be read. */
function sayDollars(text: string): string {
  const amount = dollarsIn(text);
  return amount > 0 ? formatDollars(amount) : text.trim();
}

/**
 * The first dollar amount the award fact states, with the page's own limit
 * word in front of it: "$100,000", "Up to $25,000", "Typically
 * $75,000–$200,000", "$500–$25,000". Null when the page names no amount;
 * never an estimate.
 */
export function fundingAmount(program: FundingProgram): string | null {
  const award = fundingAward(program);
  const match = award ? AMOUNT.exec(award) : null;
  const low = match?.[2];
  if (!award || !match || !low) {
    return null;
  }
  const amount = match[3]
    ? `${sayDollars(low)}–${sayDollars(match[3])}`
    : sayDollars(low);
  const limit = match[1]?.toLowerCase();
  if (limit === "typically" || /\btypically\b/iu.test(award)) {
    return `Typically ${amount}`;
  }
  return limit || match[4] ? `Up to ${amount}` : amount;
}

/**
 * The open list's counts as a page bar says them: "28 open · 1 opens Jan 11 ·
 * 2 close within 40 days". Open leads, as home says it; the ones that open
 * later sit beside it, so the two add up to the "All" chip's 29 where they
 * are read together. A zero is left out, except open.
 */
export function fundingCountFigures(
  counts: FundingCounts,
): { readonly value: string; readonly label: string }[] {
  const [first] = counts.upcoming;
  const opensLabel =
    counts.upcoming.length === 1 && first
      ? `opens ${formatBuffaloDate(first, { month: "short", year: undefined })}`
      : "open later";
  return [
    { value: counts.open.toLocaleString("en-US"), label: "open" },
    ...(counts.upcoming.length
      ? [
          {
            value: counts.upcoming.length.toLocaleString("en-US"),
            label: opensLabel,
          },
        ]
      : []),
    ...(counts.closing
      ? [
          {
            value: counts.closing.toLocaleString("en-US"),
            label: `${counts.closing === 1 ? "closes" : "close"} within ${counts.closingDays} days`,
          },
        ]
      : []),
  ];
}

/**
 * An organizer said short: its name without the aside in parentheses
 * ("Reach East (The Exchange at Beverly Gray and The Foundry)" is "Reach
 * East"). The full name stays on the program's own page.
 */
export function organizerShortName(name: string): string {
  return name.replace(/\s*\(.*\)\s*$/u, "").trim() || name;
}

/** Towns a program's own location fact can name, as `in <town>` or `<town>, NY`. */
const TOWNS: readonly (readonly [string, string])[] = [
  ["Buffalo", "buffalo"],
  ["Rochester", "rochester"],
  ["East Aurora", "east-aurora"],
  ["Hamburg", "hamburg"],
  ["Lackawanna", "lackawanna"],
  ["Lockport", "lockport"],
  ["Niagara Falls", "niagara-falls"],
  ["Orchard Park", "orchard-park"],
  ["North Tonawanda", "tonawanda"],
  ["Tonawanda", "tonawanda"],
  ["West Seneca", "west-seneca"],
  ["Williamsville", "williamsville"],
];

const RULE_PLACE_LABELS: ReadonlyMap<string, string> = new Map(
  Object.entries({
    "buffalo-city": "City of Buffalo",
    erie: "Erie County",
    niagara: "Niagara County",
    chautauqua: "Chautauqua County",
    cattaraugus: "Cattaraugus County",
    allegany: "Allegany County",
    genesee: "Genesee County",
    orleans: "Orleans County",
    wyoming: "Wyoming County",
    "upstate-ny": "Upstate NY",
    "new-york": "New York State",
  }),
);

/**
 * The town the program's own location fact puts it in ("Cohort members are
 * expected in Rochester, NY"), by name and slug; null when no fact says one.
 * A town named only as an exception ("Lockport ... not eligible") is not
 * where it is, so only "in <town>" and "<town>, NY" count.
 */
export function fundingTown(
  program: FundingProgram,
): { readonly name: string; readonly slug: string } | null {
  for (const fact of program.facts) {
    if (fact.field !== "location") {
      continue;
    }
    for (const [name, slug] of TOWNS) {
      const said = new RegExp(String.raw`\bin ${name}\b|\b${name}, NY\b`, "u");
      if (said.test(fact.text)) {
        return { name, slug };
      }
    }
  }
  return null;
}

/**
 * Where it is, said short: the town its location fact names, else the place
 * its own eligibility rules name. Null when the page says neither.
 */
export function fundingPlace(program: FundingProgram): string | null {
  const town = fundingTown(program);
  if (town) {
    return town.name;
  }
  const places = [
    ...new Set(
      program.rules.flatMap((rule) =>
        rule.kind === "place"
          ? rule.places.map((place) => RULE_PLACE_LABELS.get(place) ?? place)
          : [],
      ),
    ),
  ];
  if (!places.length) {
    return null;
  }
  return places.length <= 2 ? places.join(" · ") : `${places[0]} and more`;
}

/**
 * Who it's for in the program's own words: each eligibility quote, then any
 * quote a rule rests on that isn't one already, in the page's order.
 */
export function fundingEligibilityQuotes(
  program: FundingProgram,
): readonly string[] {
  const ruled = new Set(program.rules.map((rule) => rule.quote));
  return [
    ...new Set(
      program.facts
        .filter((fact) => fact.field === "eligibility" || ruled.has(fact.quote))
        .map((fact) => fact.quote),
    ),
  ];
}
