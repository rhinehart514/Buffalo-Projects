import { withoutPayNote } from "@/jobs/listingTrust";

/*
 * A save and an opened application keep the words that said what a job paid or
 * a program awards. The words are ours to change, so they are never compared:
 * what they state is.
 */

const PERIODS = [
  ["hour", /^h/u],
  ["day", /^d/u],
  ["week", /^w/u],
  ["month", /^m/u],
  ["year", /^(?:y|ann)/u],
  ["semester", /^s/u],
] as const;
const PERIOD =
  /(?:\/\s*|\b(?:per|an?|each)\s+)(hours?|hrs?|days?|weeks?|wks?|months?|mos?|years?|yrs?|annum|semesters?)\b|\b(hourly|daily|weekly|monthly|yearly|annually|annual)\b/iu;
const UNIT = String.raw`(?:\s*(?:\/|\bper\b|\ban?\b)?\s*(?:hour|hourly|hr|day|daily|week|weekly|wk|month|monthly|mo|year|yearly|yr|annually|annum)\b\.?)?`;
const FIGURE =
  /(\$)?\s*(\d[\d,]*(?:\.\d+)?)\.?(?:\s*(k|m|b|thousand|million|billion)\b)?/giu;
const JOINS = new RegExp(
  String.raw`^\s*(?:USD)?${UNIT}\s*(?:-|–|—|to|through|and|up to)\s*$`,
  "iu",
);
const SCALE = new Map([
  ["k", 1_000],
  ["t", 1_000],
  ["m", 1_000_000],
  ["b", 1_000_000_000],
]);

interface Figure {
  readonly amount: number;
  /** How far a shortened figure ("$49.9K") may be from the one it shortens. */
  readonly rounding: number;
}

interface StatedMoney {
  /** The one amount, or both ends of the range, that the words lead with. */
  readonly lead: readonly Figure[];
  /** Every other amount: a bonus, a shift differential. */
  readonly others: readonly Figure[];
  readonly period: string | null;
  readonly bound: "least" | "most" | null;
}

function figure(digits: string, scale: string | undefined): Figure {
  const by = SCALE.get(scale?.charAt(0).toLowerCase() ?? "") ?? 1;
  const decimals = digits.split(".")[1]?.length ?? 0;
  return {
    amount: Number(digits.replaceAll(",", "")) * by,
    // Our short wording keeps at least one decimal of a thousand or a million.
    rounding: by === 1 ? 0.005 : (by / 10 ** Math.max(1, decimals)) * 0.501,
  };
}

/** What pay or award words state; null when they give no figure. */
function readStatedMoney(words: string): StatedMoney | null {
  const text = withoutPayNote(words);
  const found = [...text.matchAll(FIGURE)].map((match) => ({
    start: match.index,
    end: match.index + match[0].length,
    dollar: match[1] !== undefined,
    digits: match[2] ?? "",
    scale: match[3],
  }));
  const joined = found.map((each, index) => {
    const before = found[index - 1];
    return before ? JOINS.test(text.slice(before.end, each.start)) : false;
  });
  // Beside "$20", a bare number is money only as the range's other end.
  const signed = found.some(({ dollar }) => dollar);
  const money = found.flatMap((each, index) => {
    const next = joined[index + 1] ? found[index + 1] : undefined;
    const previous = joined[index] ? found[index - 1] : undefined;
    if (signed && !each.dollar && !next?.dollar && !previous?.dollar) {
      return [];
    }
    // "$120–205K": the K is for both ends.
    const scale = each.scale ?? (next && !next.dollar ? next.scale : undefined);
    return [{ ...figure(each.digits, scale), joined: previous !== undefined }];
  });
  if (!money.length) {
    return null;
  }
  const [low, high, ...rest] = money;
  const range = high?.joined ? [low!, high] : [low!];
  const [, unit, adverb] = PERIOD.exec(text) ?? [];
  const period = (unit ?? adverb)?.toLowerCase();
  return {
    lead: high?.joined && low!.amount === high.amount ? [range[0]!] : range,
    others: high?.joined ? rest : money.slice(1),
    period:
      period === undefined
        ? null
        : (PERIODS.find(([, initial]) => initial.test(period))?.[0] ?? null),
    bound: /\b(?:up to|maximum|max|not exceed|or less)\b/iu.test(text)
      ? "most"
      : /\b(?:from|starting|minimum|at least)\b/iu.test(text)
        ? "least"
        : null,
  };
}

function matches(one: Figure, other: Figure): boolean {
  return (
    Math.abs(one.amount - other.amount) <=
    Math.max(one.rounding, other.rounding)
  );
}

const within = (some: readonly Figure[], all: readonly Figure[]) =>
  some.every((each) => all.some((other) => matches(each, other)));

/** Two statements differ only when both make one. */
const differ = (one: string | null, other: string | null) =>
  one !== null && other !== null && one !== other;

/**
 * Whether two wordings of pay or an award state different money. Words with no
 * figure ("In the posting") state none, so they are never a change by
 * themselves; a figure where there were only words is.
 */
export function moneyChanged(was: string, now: string): boolean {
  const before = readStatedMoney(was);
  const after = readStatedMoney(now);
  if (!before || !after) {
    return after !== null;
  }
  return (
    before.lead.length !== after.lead.length ||
    before.lead.some((each, index) => !matches(each, after.lead[index]!)) ||
    // One wording may leave out a bonus the other names; neither contradicts.
    (!within(before.others, after.others) &&
      !within(after.others, before.others)) ||
    differ(before.period, after.period) ||
    // A limit is not the amount itself. "From" is dropped by our short wording,
    // so only its opposite contradicts it.
    differ(before.bound, after.bound) ||
    (before.bound === "most") !== (after.bound === "most")
  );
}
