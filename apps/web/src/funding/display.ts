import { fundingAgentPrompt } from "./agentPrompt";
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

/** Deadlines within `days` of today, soonest first. */
export function fundingClosingWithin(
  programs: readonly FundingProgram[],
  today: string,
  days: number,
): FundingProgram[] {
  return programs
    .map((program) => ({ program, left: fundingDaysLeft(program, today) }))
    .filter(
      (entry): entry is { program: FundingProgram; left: number } =>
        entry.left !== null && entry.left <= days,
    )
    .sort(
      (a, b) => a.left - b.left || a.program.name.localeCompare(b.program.name),
    )
    .map((entry) => entry.program);
}

/** A dollar amount as an organizer writes it: "$100K", "$3,000,000", "$1 million". */
export const MONEY = String.raw`\$\d+(?:,\d{3})*(?:\.\d+)?(?:\s?(?:K|M|million|billion)\b)?`;
const AMOUNT = new RegExp(
  String.raw`(?:(up to|maximum|max\.?|not exceed|typically)\s+)?(${MONEY})(?:\s+(?:to|up to|-|–)\s+(${MONEY}))?(\s+or less)?`,
  "iu",
);

/**
 * The first dollar amount the award fact states, with the page's own limit
 * word in front of it: "$100K", "Up to $25,000", "Typically $75,000",
 * "$500 to $25,000". Null when the page names no amount; never an estimate.
 */
export function fundingAmount(program: FundingProgram): string | null {
  const award = fundingAward(program);
  const match = award ? AMOUNT.exec(award) : null;
  const low = match?.[2];
  if (!award || !match || !low) {
    return null;
  }
  const amount = match[3] ? `${low} to ${match[3]}` : low;
  const limit = match[1]?.toLowerCase();
  if (limit === "typically" || /\btypically\b/iu.test(award)) {
    return `Typically ${amount}`;
  }
  return limit || match[4] ? `Up to ${amount}` : amount;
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
