import { z } from "zod";

import { FUNDING_SECTORS } from "./contracts";
import {
  FUNDING_AGES,
  FUNDING_PLACES,
  FUNDING_RAISED,
  FUNDING_TEAMS,
  type FundingAnswers,
  type FundingPlace,
} from "./fit";

/**
 * check_funding_fit over MCP takes what a founder would say: "Buffalo", a
 * team of 4, 18 months, "$500k". Agents sent those and the enums refused them
 * (12/10 protocol journey). Each is read into the site's enums here, and a
 * value that names nothing we know is refused with the values, never guessed.
 */

// Outside-the-state phrases go first: "outside New York" also names New York.
const PLACE_WORDS: ReadonlyArray<readonly [RegExp, FundingPlace]> = [
  [
    /\b(?:outside (?:of )?(?:new york|ny)|out of state|canada|ontario|toronto|pennsylvania|pa|ohio|california|ca|massachusetts|texas)\b/u,
    "outside-ny",
  ],
  [/\b(?:city of buffalo|buffalo)\b(?!.*\bcounty\b)/u, "buffalo-city"],
  [
    /\b(?:niagara|lockport|north tonawanda|lewiston|youngstown|wheatfield)\b/u,
    "niagara",
  ],
  [
    /\b(?:erie|amherst|cheektowaga|tonawanda|west seneca|lackawanna|hamburg|orchard park|williamsville|lancaster|clarence|kenmore|depew|east aurora|grand island|elma|alden|springville)\b/u,
    "erie",
  ],
  [/\b(?:chautauqua|jamestown|dunkirk|fredonia|westfield)\b/u, "chautauqua"],
  [/\b(?:cattaraugus|olean|salamanca|ellicottville)\b/u, "cattaraugus"],
  [/\b(?:allegany|wellsville|alfred|cuba)\b/u, "allegany"],
  [/\b(?:genesee|batavia|le roy)\b/u, "genesee"],
  [/\b(?:orleans|albion|medina)\b/u, "orleans"],
  [/\b(?:wyoming|warsaw|perry|attica)\b/u, "wyoming"],
  [
    /\b(?:new york|ny|nys|rochester|syracuse|albany|nyc|manhattan|brooklyn|ithaca|binghamton|utica|long island)\b/u,
    "other-ny",
  ],
];

function readPlace(value: string): FundingPlace | null {
  const text = value.trim().toLocaleLowerCase();
  const exact = z.enum(FUNDING_PLACES).safeParse(text);
  if (exact.success) {
    return exact.data;
  }
  return PLACE_WORDS.find(([pattern]) => pattern.test(text))?.[1] ?? null;
}

/** "Under 10 people" and "less than 6 months" stop short of the number named. */
const SHORT_OF = /(?:\b(?:under|less than|fewer than|below)|<)\s*\$?\s*\d/iu;
const shortOf = (value: number | string, amount: number) =>
  SHORT_OF.test(String(value)) ? amount - 1 : amount;

/** The first number in "4 people" or "$1.5M", with k/m suffixes. */
function readNumber(value: number | string): number | null {
  const number = z.number().safeParse(value);
  if (number.success) {
    return Number.isFinite(number.data) ? number.data : null;
  }
  const match = /(-?\d[\d,]*(?:\.\d+)?)\s*(k|m|mm|million|thousand)?\b/iu.exec(
    String(value),
  );
  if (!match?.[1]) {
    return null;
  }
  const base = Number(match[1].replaceAll(",", ""));
  const unit = match[2]?.toLocaleLowerCase();
  const scale =
    unit === "k" || unit === "thousand"
      ? 1_000
      : unit === "m" || unit === "mm" || unit === "million"
        ? 1_000_000
        : 1;
  return Number.isFinite(base) ? shortOf(value, base * scale) : null;
}

function readTeam(value: number | string): FundingAnswers["team"] | null {
  const exact = z.enum(FUNDING_TEAMS).safeParse(value);
  if (exact.success) {
    return exact.data;
  }
  const people = readNumber(value);
  if (people === null || people < 1) {
    return null;
  }
  return people <= 5
    ? "up-to-5"
    : people <= 9
      ? "6-9"
      : people <= 100
        ? "10-100"
        : "over-100";
}

function readAgeMonths(months: number): FundingAnswers["age"] | null {
  if (!Number.isFinite(months) || months < 0) {
    return null;
  }
  return months < 6 ? "under-6m" : months < 48 ? "under-4y" : "4y-plus";
}

/** A length of time in one unit; a range ("2-4 years") is read by its lower end. */
const lengthIn = (unit: string) =>
  new RegExp(
    String.raw`(\d+(?:\.\d+)?)(?:\s*(?:-|–|—|to|and|or)\s*\d+(?:\.\d+)?)?\s*(?:${unit})\b`,
    "u",
  );

/** Months in each word for a length of time; "18m" is months here, not millions. */
const AGE_UNITS: ReadonlyArray<readonly [RegExp, number]> = [
  [lengthIn("years?|yrs?|y"), 12],
  [lengthIn("months?|mos?|mths?|m"), 1],
  [lengthIn("weeks?|wks?|w"), 12 / 52],
  [lengthIn("days?|d"), 12 / 365],
];

function readAge(value: number | string): FundingAnswers["age"] | null {
  const months = z.number().safeParse(value);
  if (months.success) {
    return readAgeMonths(months.data);
  }
  const text = String(value).trim().toLocaleLowerCase();
  const exact = z.enum(FUNDING_AGES).safeParse(text);
  if (exact.success) {
    return exact.data;
  }
  if (/\b(?:not (?:started|operating|yet)|pre-?launch|idea)\b/u.test(text)) {
    return "not-started";
  }
  for (const [pattern, months] of AGE_UNITS) {
    const amount = pattern.exec(text)?.[1];
    if (amount) {
      return readAgeMonths(shortOf(text, Number(amount) * months));
    }
  }
  const amount = readNumber(text);
  // "since 2023" names a year, not a length of time.
  if (amount === null || /\b(?:19|20)\d{2}\b/u.test(text)) {
    return null;
  }
  return readAgeMonths(
    /\b(?:years?|yrs?)\b/u.test(text) ? amount * 12 : amount,
  );
}

function readRaised(value: number | string): FundingAnswers["raised"] | null {
  const text = String(value).trim().toLocaleLowerCase();
  const exact = z.enum(FUNDING_RAISED).safeParse(text);
  if (exact.success) {
    return exact.data;
  }
  if (/\b(?:nothing|none|bootstrapped|zero)\b/u.test(text)) {
    return "none";
  }
  const dollars = readNumber(value);
  if (dollars === null || dollars < 0) {
    return null;
  }
  return dollars === 0 ? "none" : dollars < 2_000_000 ? "under-2m" : "2m-plus";
}

/** Words that name a field; shared with the count of searches that found nothing. */
export const FUNDING_SECTOR_WORDS: ReadonlyArray<
  readonly [RegExp, (typeof FUNDING_SECTORS)[number]]
> = [
  [/\b(?:software|saas|ai|app|tech|fintech|edtech|healthtech)\b/u, "software"],
  [/\b(?:clean ?tech|clean energy|climate|solar|energy)\b/u, "cleantech"],
  [/\b(?:manufactur\w*|hardware|devices?|robotics)\b/u, "manufacturing"],
  [/\b(?:photonics|optics|imaging|lasers?)\b/u, "photonics"],
  [/\b(?:food|agricultur\w*|farm\w*|beverage)\b/u, "food-agriculture"],
  [/\b(?:retail|services?|restaurant|shop|store)\b/u, "retail-services"],
];

function readSector(value: string): FundingAnswers["sector"] | null {
  const text = value.trim().toLocaleLowerCase();
  const exact = z.enum(FUNDING_SECTORS).safeParse(text);
  if (exact.success) {
    return exact.data;
  }
  return (
    FUNDING_SECTOR_WORDS.find(([pattern]) => pattern.test(text))?.[1] ?? null
  );
}

const numberOrText = (description: string) =>
  z
    .union([z.number(), z.string().trim().min(1).max(120)])
    .describe(description);

/** The published fields: plain types, so tools/list shows a real schema. */
export const naturalFundingAnswerFields = {
  place: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .optional()
    .describe(
      `Where the company is, in plain words ("Buffalo", "Amherst", "Niagara County", "Rochester", "Toronto") or one of ${FUNDING_PLACES.join(", ")}.`,
    ),
  age: numberOrText(
    `How long the company has operated: months as a number (18), words ("2 years", "not started"), or one of ${FUNDING_AGES.join(", ")}.`,
  ).optional(),
  team: numberOrText(
    `How many people work on it, as a number (4), or one of ${FUNDING_TEAMS.join(", ")}.`,
  ).optional(),
  raised: numberOrText(
    `Outside money raised so far, in dollars (500000, "$1.5M", "none"), or one of ${FUNDING_RAISED.join(", ")}.`,
  ).optional(),
  sector: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .optional()
    .describe(
      `What the company does ("AI software", "hardware", "food") or one of ${FUNDING_SECTORS.join(", ")}; hardware and devices fit manufacturing.`,
    ),
  mwbeCertified: z
    .boolean()
    .optional()
    .describe(
      "Whether New York State certifies it as a minority- or women-owned business.",
    ),
};

export type NaturalFundingAnswers = {
  [K in keyof typeof naturalFundingAnswerFields]?: z.infer<
    (typeof naturalFundingAnswerFields)[K]
  >;
};

/** Reads natural answers into the site's enums, or names what it couldn't read. */
export function readFundingAnswers(
  input: NaturalFundingAnswers,
): { ok: true; answers: FundingAnswers } | { ok: false; error: string } {
  const unread: string[] = [];
  const read = <V extends number | string, T>(
    field: string,
    value: V | undefined,
    reader: (value: V) => T | null,
    hint: string,
  ): T | undefined => {
    if (value === undefined) {
      return undefined;
    }
    const result = reader(value);
    if (result === null) {
      unread.push(`${field} "${value}": ${hint}`);
      return undefined;
    }
    return result;
  };
  const answers: FundingAnswers = {
    place: read(
      "place",
      input.place,
      readPlace,
      `name a town, county or state, or use ${FUNDING_PLACES.join(", ")}`,
    ),
    age: read(
      "age",
      input.age,
      readAge,
      `give months as a number or use ${FUNDING_AGES.join(", ")}`,
    ),
    team: read(
      "team",
      input.team,
      readTeam,
      `give a number of people or use ${FUNDING_TEAMS.join(", ")}`,
    ),
    raised: read(
      "raised",
      input.raised,
      readRaised,
      `give dollars or use ${FUNDING_RAISED.join(", ")}`,
    ),
    sector: read(
      "sector",
      input.sector,
      readSector,
      `use ${FUNDING_SECTORS.join(", ")}`,
    ),
    mwbeCertified: input.mwbeCertified,
  };
  return unread.length
    ? { ok: false, error: `Could not read ${unread.join("; ")}.` }
    : { ok: true, answers };
}
