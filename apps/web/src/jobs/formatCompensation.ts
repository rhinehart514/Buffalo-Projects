import { formatPay, type PayAmounts } from "./listingTrust";
import type { PayField } from "./payFactAdmission";

type Period = PayAmounts["period"];

const PERIOD_PATTERNS: readonly (readonly [Period, RegExp])[] = [
  ["hour", /\b(?:hours?|hourly|hrs?)\b/iu],
  ["day", /\b(?:days?|daily)\b/iu],
  ["week", /\b(?:weeks?|weekly|wk)\b/iu],
  ["month", /\b(?:months?|monthly)\b/iu],
  ["year", /\b(?:years?|yearly|annual|annually|annum|yr)\b/iu],
];

/**
 * Words a hiring system wraps around the amounts that change nothing about
 * them: "Base Wage:", "per", "(USD)", "Plus Generous Benefits Package",
 * "STARTING … FULL". Any other word ("Substitute", "Stipend", "step 8",
 * "Certified") keeps the source's own wording.
 */
const FRAMING =
  /\b(?:from|to|up|starting|start|full|top|rate|range|base|wage|salary|pay|per|p|an?|usd|plus|generous|benefits|package|commensurate|with|experience|based|on|hours?|hourly|hrs?|days?|daily|weeks?|weekly|wk|months?|monthly|years?|yearly|annual|annually|annum|yr)\b/giu;
const LOWER_BOUND = /\b(?:from|starting|start)\b|\+/iu;
const UPPER_BOUND = /\bup to\b/iu;
const AMOUNT = /\d[\d,]*(?:\.\d+)?/gu;

/**
 * The source's pay text with markup and noise removed but every word kept:
 * "Up to 45000.00 (USD) Annually" reads "Up to 45000 USD Annually".
 */
export function cleanPayWording(text: string): string {
  return text
    .replace(/<[^>]*>/gu, " ")
    .replace(/&nbsp;|&#160;/gu, " ")
    .replace(/\(\s*USD\s*\)/gu, "USD")
    .replace(/(\d)\.00(?!\d)/gu, "$1")
    .replace(/\s+/gu, " ")
    .trim();
}

/**
 * Reads the source's own pay text as amounts, only when it says nothing the
 * amounts would lose: its numbers are exactly the hiring system's min and
 * max, its only other words are framing, and the period is the one it
 * states (none stated reads as no period, never a guessed one). Null when it
 * cannot be read that confidently.
 */
function readStatedPay(
  text: string,
  compensation: PayField,
): { pay: PayAmounts; bound: "from" | "up to" | null } | null {
  const { min, max } = compensation;
  const expected = new Set(
    [min, max].filter((value): value is number => value !== null),
  );
  const numbers = [...text.matchAll(AMOUNT)].map((match) => match[0]);
  if (
    expected.size === 0 ||
    numbers.length === 0 ||
    numbers.length > 2 ||
    // "$25.175" or "$22.8087" would be rounded by a cents format.
    numbers.some((number) => /\.\d{3,}/u.test(number))
  ) {
    return null;
  }
  const values = numbers.map((number) => Number(number.replaceAll(",", "")));
  if (
    values.length !== expected.size &&
    !(values.length === 2 && values[0] === values[1])
  ) {
    return null;
  }
  if (!values.every((value) => expected.has(value))) {
    return null;
  }
  const leftover = text
    .replace(AMOUNT, " ")
    .replace(FRAMING, " ")
    .replace(/[\s$:;,.*/+()\-–—]+/gu, "");
  if (leftover) {
    return null;
  }
  const stated = PERIOD_PATTERNS.filter(([, pattern]) => pattern.test(text));
  if (stated.length > 1) {
    return null;
  }
  const period = stated[0]?.[0] ?? "unknown";
  if (period !== "unknown" && period !== compensation.period) {
    return null;
  }
  const single = values.length === 1;
  const bound =
    min !== null && max === null
      ? "from"
      : min === null && max !== null
        ? "up to"
        : single && UPPER_BOUND.test(text)
          ? "up to"
          : single && LOWER_BOUND.test(text)
            ? "from"
            : null;
  return {
    pay: { min, max, period, currency: compensation.currency },
    bound,
  };
}

function withBound(pay: PayAmounts, bound: "from" | "up to" | null): string {
  if (bound === "from") {
    return `From ${formatPay({ ...pay, min: pay.min ?? pay.max, max: null })}`;
  }
  if (bound === "up to") {
    return `Up to ${formatPay({ ...pay, min: null, max: pay.max ?? pay.min })}`;
  }
  return formatPay(pay);
}

/**
 * Posted pay in the site's one wording ("$90,000–$110,000 a year", "Up to
 * $45,000 a year"), read from what the source said. Text that can't be read
 * confidently stays in the source's words, cleaned of markup and "(USD)".
 */
export function formatCompensation(job: {
  readonly compensation: PayField | null;
}): string {
  const compensation = job.compensation;
  if (!compensation) {
    return "Not listed";
  }
  // "Salary Range: $0.00" is an empty hiring-system field, not pay.
  const amounts = [compensation.min, compensation.max].filter(
    (value) => value !== null,
  );
  if (amounts.length > 0 && amounts.every((value) => value <= 0)) {
    return "Not listed";
  }
  const text = cleanPayWording(compensation.original ?? "");
  if (text) {
    const read = readStatedPay(text, compensation);
    return read ? withBound(read.pay, read.bound) : text;
  }
  const { min, max, period, currency } = compensation;
  if (min !== null && max !== null) {
    return formatPay({ min, max, period, currency });
  }
  if (min !== null) {
    return `From ${formatPay({ min, max, period, currency })}`;
  }
  if (max !== null) {
    return `Up to ${formatPay({ min, max, period, currency })}`;
  }
  return "Not listed";
}
