/**
 * What an employer says about one of its roles, and how long that stays
 * worth showing. Client-safe: the same words are previewed on the reply
 * screen and shown on the Organization and job pages.
 */
import { BUFFALO_TIME_ZONE } from "@/time/buffaloDate";
import { DAY_MS } from "@/time/duration";

export const EMPLOYER_ANSWERS = [
  "still_hiring",
  "filled",
  "always_open",
] as const;
export type EmployerAnswer = (typeof EMPLOYER_ANSWERS)[number];

/** The button for each answer. */
export const ANSWER_LABELS: Record<EmployerAnswer, string> = {
  still_hiring: "Still hiring",
  filled: "Filled",
  always_open: "Always hiring",
};

/** How an answer reads after "Moog said Nov 10:". */
const ANSWER_SAID: Record<EmployerAnswer, string> = {
  still_hiring: "still hiring.",
  filled: "filled.",
  always_open: "always hiring for this.",
};

/** What a person who asked is told, as the employer's move on their exchange. */
export const ANSWER_FOR_ASKER: Record<EmployerAnswer, string> = {
  still_hiring: "Still hiring.",
  filled: "Filled.",
  always_open: "Always hiring for this.",
};

/**
 * An answer stops showing this long after it was given, and we ask again. How
 * often we may email and how long a reply link opens follow from it.
 */
export const ANSWER_FRESH_DAYS = 30;

export interface PublishedAnswer {
  readonly answer: EmployerAnswer;
  /** When the employer published it. */
  readonly at: string;
}

const DAY = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: BUFFALO_TIME_ZONE,
});

/** "Nov 10", in Buffalo time. */
export function shortDay(iso: string): string {
  return DAY.format(new Date(iso));
}

/** The exact line job seekers see: "Moog said Nov 10: still hiring." */
export function answerLine(
  organizationName: string,
  answer: EmployerAnswer,
  at: string,
): string {
  return `${organizationName} said ${shortDay(at)}: ${ANSWER_SAID[answer]}`;
}

/** An old "still hiring" is a guess, so an answer is shown only while it is fresh. */
export function isFreshAnswer(at: string, nowMs: number): boolean {
  const given = Date.parse(at);
  return (
    Number.isFinite(given) &&
    nowMs - given <= ANSWER_FRESH_DAYS * DAY_MS &&
    given <= nowMs + 60_000
  );
}
