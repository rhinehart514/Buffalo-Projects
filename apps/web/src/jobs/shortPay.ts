import { compactPay } from "@/jobs/compactPay";

/**
 * Pay on one line, the way every job row and headline shows it: the site's
 * own wording shortened by `compactPay` ("$24.50–30/hr"), and the employer's
 * wording tidied when it is one amount or one range ("$3,375. - $4,093."
 * reads "$3,375–4,093"). Amounts are never rounded, and a unit appears only
 * when the employer wrote one. The full words stay on the job's page
 * (`employerPayWords`).
 */

const AMOUNT = String.raw`\$?\s*(\d[\d,]*(?:\.\d+)?)\.?`;
const UNIT = String.raw`(?:\s*(?:\/|\bper\b|\ban?\b)\s*(hour|hourly|hr|day|daily|week|weekly|month|monthly|year|yearly|yr)\b\.?)?`;
const WORDING = new RegExp(
  String.raw`^(starting(?:\s+at)?|from|up\s+to)?:?\s*${AMOUNT}${UNIT}(?:\s*(?:-|–|—|to)\s*${AMOUNT}${UNIT})?(.*)$`,
  "iu",
);
const LABEL =
  /^(?:salary|pay|wage|compensation)(?:\s+(?:range|rate))?\s*:\s*/iu;
/** What this site adds after an employer's own words. */
const NOTE = /\s*\((?:employer’s wording|posted as “[^”]*”)\)$/u;

const UNITS: readonly (readonly [RegExp, string])[] = [
  [/^h/iu, "/hr"],
  [/^d/iu, "/day"],
  [/^w/iu, "/wk"],
  [/^m/iu, "/mo"],
  [/^y/iu, "/yr"],
];

/** Longer than this and not an amount, it is a note about pay, not pay. */
const LONGEST = 60;

function amount(text: string): string {
  const [whole = "", cents] = text.replaceAll(",", "").split(".");
  const grouped = Number(whole).toLocaleString("en-US");
  return cents === undefined || /^0+$/u.test(cents)
    ? grouped
    : `${grouped}.${cents.padEnd(2, "0")}`;
}

function wording(pay: string): string {
  const text = pay.replace(NOTE, "").replace(LABEL, "").trim();
  const match = WORDING.exec(text);
  if (!match) {
    return text.length > LONGEST ? "In the posting" : text;
  }
  const [, bound, low = "", lowUnit, high, highUnit, tail = ""] = match;
  const said = highUnit ?? lowUnit;
  // Two ends in two units are not one range.
  if (lowUnit && highUnit && lowUnit[0] !== highUnit[0]) {
    return text;
  }
  const dollars = /\$|\bUSD\b/u.test(text) ? "$" : "";
  const range = high ? `${amount(low)}–${amount(high)}` : amount(low);
  const unit = UNITS.find(([pattern]) => said && pattern.test(said))?.[1] ?? "";
  // "USD a year" is a unit after the currency; any other word stays a word.
  const rest = tail.replace(/^\s*USD\b/u, "").trim();
  const later = new RegExp(`^${UNIT}$`, "iu").exec(` ${rest}`)?.[1];
  const lateUnit =
    UNITS.find(([pattern]) => later && pattern.test(later))?.[1] ?? "";
  const words =
    rest && !lateUnit
      ? ` ${rest.replace(/^[A-Z](?=[a-z])/u, (first) => first.toLowerCase())}`
      : "";
  const lead = bound ? (/^up/iu.test(bound) ? "Up to " : "From ") : "";
  return `${lead}${dollars}${range}${unit}${lateUnit}${words}`;
}

export function shortPay(pay: string): string {
  const compact = compactPay(pay);
  return compact === pay ? wording(pay) : compact;
}

/**
 * The employer's own words about pay, when the short line had to tidy them;
 * null when the line already is the site's wording and says it all.
 */
export function employerPayWords(pay: string): string | null {
  if (compactPay(pay) !== pay) {
    return null;
  }
  const words = pay.replace(/\s*\(employer’s wording\)$/u, "").trim();
  return words === shortPay(pay) ? null : words;
}
