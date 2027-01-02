import { PAY_PERIODS, type JobPay } from "@buffalo/schema";

import { isPlausibleJobPay, isPlausiblePay } from "./payPlausibility";
import type { Compensation, JobFacts } from "./schema";

/**
 * What counts as the employer's own pay. The site, the jobs API, MCP, the CSV
 * files, the job history and the monthly editions all read it from here.
 */

/**
 * Money that is not the employer's base pay: commission, an average, on-target
 * earnings, a bonus or tips. "$2,003 average monthly commission" and "earn
 * $47,000 to $75,000, including … commission" describe what someone might
 * make, not what the employer pays.
 */
const NOT_BASE_PAY =
  /\b(?:commissions?|average|avg|on[- ]target|bonus(?:es)?|tips|gratuit(?:y|ies))\b|\bOTE\b/iu;

/**
 * An extra added on top of a stated base: "$40-80 per hour plus commission",
 * "$23-$25 per hour + commission". The base before it is still the employer's.
 */
const ON_TOP_OF_BASE =
  /(?:\bplus|\+)\s+(?:[^\s.;]+\s+){0,3}?(?:commissions?|bonus(?:es)?|tips|gratuit(?:y|ies))\b/giu;

/** Words that name an amount as the base itself: "Starting Wage: $27.50". */
const NAMES_BASE_PAY =
  /\b(?:(?:starting|base|hourly|pay|salary|wage) (?:pay|rate|range|wage|salary)|rate of pay|salary|wages?)\b/iu;

/**
 * An amount named as everything someone might make, not the base: "total
 * compensation ranges between $45,000 - $90,000 and is a combination of base
 * salary plus earned commissions", "Total Potential Annual Earnings".
 */
const TOTAL_EARNINGS =
  /\b(?:total (?:[a-z]+ ){0,3}?(?:compensation|earnings|cash|pay|income)|gross pay|(?:first[- ]year|potential|typical|annual) (?:[a-z]+ ){0,2}?earnings)\b(?! package)/iu;
/** The same label after the amount: "$60,000 - $90,000 in total compensation". */
const TOTAL_AFTER =
  /\$\s?\d[^$]*?\b(?:in|of|as) (?:[a-z]+ )?total (?:[a-z]+ ){0,2}?(?:compensation|earnings|cash|pay|income)\b(?! package)/iu;
const EXTRA_MONEY =
  /\b(?:commissions?|bonus(?:es)?|tips|gratuit(?:y|ies)|incentives?)\b/iu;

/**
 * A sentence with no amount of its own that says what the quoted amount is
 * made of: "This includes commission.", "Commission included.", "The range
 * reflects average tips.", "Pay is commission based."
 */
const MADE_OF_OTHER_MONEY = [
  /(?:^|\b(?:(?:this|that|these|it|which)(?! (?:position|role|job|opportunity|career|company|team))|figures?|amounts?|ranges?|rates?|pay|salary|salaries|wages?|earnings|(?<!total )compensation)\b[^.!?]*?)\W*\b(?:includ(?:es?|ing)|inclusive of|made up of|consists? of|comprise[sd]?|combin(?:es?|ing|ation)|reflects?|assum(?:es?|ing)|factors? in|based on|depends? on|(?:is|are) (?:an? |the )?(?:estimated )?(?:average|on[- ]target|OTE))\b/iu,
  /\b(?:commissions?|bonus(?:es)?|tips|gratuit(?:y|ies))(?: (?:is|are))?[- ](?:based|included|only)\b/iu,
];
const LEAVES_IT_OUT =
  /\b(?:not|n['’]t|never|without|exclud(?:es?|ing))\b[^.!?]*\b(?:includ|inclusive|commission|bonus|tips|gratuit)|\bexclusive of\b|\bin addition to (?:an? |the |your |this )?(?:base|hourly|regular|salary|wages?)\b/iu;

const STATES_AMOUNT = /\$\s?\d/u;

function sentencesOf(text: string): readonly string[] {
  return text.split(/\n+|(?<=[.!?])\s+(?=[A-Z*•(])/u);
}

function saysAmountIsOtherMoney(sentence: string): boolean {
  return (
    NOT_BASE_PAY.test(sentence) &&
    !LEAVES_IT_OUT.test(sentence) &&
    MADE_OF_OTHER_MONEY.some((pattern) => pattern.test(sentence))
  );
}

/**
 * True when pay wording describes commission, averages, OTE, bonus or tips.
 *
 * A quote often carries the sentences around the amount. When the amount's own
 * sentence names it as base pay, the others don't count against it: Aldi's
 * "Average Hours: 38 hours per week / Starting Wage: $27.50 per hour" is a
 * wage, and Andersen's "This position earns commission in addition to base
 * pay. Your hourly rate will be $18/hr" is an hourly rate. They do when they
 * say what the amount is made of: "Salary: $60,000. This includes commission."
 */
export function quotesNonBasePay(text: string | null | undefined): boolean {
  if (!text) {
    return false;
  }
  if (
    EXTRA_MONEY.test(text) &&
    sentencesOf(text).some(
      (sentence) =>
        STATES_AMOUNT.test(sentence) &&
        // The words before the amount are the ones that name it.
        (TOTAL_EARNINGS.test(sentence.split("$", 1)[0] ?? "") ||
          TOTAL_AFTER.test(sentence)),
    )
  ) {
    return true;
  }
  const words = text.replace(ON_TOP_OF_BASE, "");
  if (!NOT_BASE_PAY.test(words)) {
    return false;
  }
  const sentences = sentencesOf(words);
  const amounts = sentences.filter((sentence) => STATES_AMOUNT.test(sentence));
  return (
    amounts.length === 0 ||
    sentences.some(
      (sentence) =>
        !amounts.includes(sentence) && saysAmountIsOtherMoney(sentence),
    ) ||
    amounts.some(
      (sentence) =>
        NOT_BASE_PAY.test(sentence) || !NAMES_BASE_PAY.test(sentence),
    )
  );
}

/** The parts of a hiring system's pay field every snapshot version carries. */
export type PayField = Pick<
  Compensation,
  "original" | "currency" | "min" | "max" | "period" | "provenance"
>;

/** A job's pay field and the pay read from its posting, as a snapshot holds them. */
export interface PayEvidence {
  readonly compensation: PayField | null;
  readonly facts: { readonly pay: JobFacts["pay"] };
}

/** The pay field, unless it is an estimate or its words describe other money. */
export function employerPayField(field: PayField | null): PayField | null {
  return field &&
    field.provenance !== "estimated" &&
    !quotesNonBasePay(field.original)
    ? field
    : null;
}

function isPayPeriod(value: string): value is JobPay["period"] {
  return PAY_PERIODS.some((period) => period === value);
}

/** The employer's pay field as a fact, when it states a real rate. */
export function sourceFieldPay(compensation: PayField | null): JobFacts["pay"] {
  const field = employerPayField(compensation);
  if (
    field === null ||
    field.currency === null ||
    !isPayPeriod(field.period) ||
    !isPlausiblePay(field.min, field.max, field.period)
  ) {
    return null;
  }
  return {
    value: {
      min: field.min,
      max: field.max,
      period: field.period,
      currency: field.currency,
    },
    quote: field.original,
    origin: "source-field",
  };
}

/**
 * Pay the employer posted, as amounts a reader can compare, with where it was
 * read: the hiring system's pay field when it is a rate, else the range quoted
 * from the employer's description. Null when the employer posted no pay, or
 * posted it in a form that is not a rate. Never an estimate.
 */
export function employerPayFact(job: PayEvidence): JobFacts["pay"] {
  const field = sourceFieldPay(job.compensation);
  if (field) {
    return field;
  }
  const { pay } = job.facts;
  return pay &&
    (pay.origin === "source-field" || pay.quote) &&
    !quotesNonBasePay(pay.quote) &&
    isPlausibleJobPay(pay.value)
    ? pay
    : null;
}

export function employerPayRange(job: PayEvidence): JobPay | null {
  return employerPayFact(job)?.value ?? null;
}
