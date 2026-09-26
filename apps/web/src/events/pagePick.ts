// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// PAGE PICK
// One Jev request per block: is it one event or a monthly session, and which
// of code's candidate spans (pageCandidates.ts) is its title, time, monthly
// rule, venue, and link, and which dates it is held on. The reviewed
// selection rule below turns Jev's probabilities into picks.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import type { BlockCandidates, Candidate } from "./pageCandidates";
import type { PageBlock } from "./pageEventContracts";
import { pickSpan, spanChoice, SPAN_PICK_RULE } from "./spanChoice";

import {
  choiceAnswerSchema,
  choiceFromEnum,
  noul,
  NoulAnswerSchema,
  type JevAnswers,
} from "@/services/jev";

export const BLOCK_KINDS = ["single", "recurring", "course", "none"] as const;
export type BlockKind = (typeof BLOCK_KINDS)[number];

const KIND_QUESTION = choiceFromEnum(
  "What does `block`, one part of an organization's web page, describe?",
  BLOCK_KINDS,
  {
    single:
      "One public event people can attend on a stated date, such as a workshop, meetup, talk, clinic, or reception.",
    recurring:
      "One public session that repeats on a stated schedule, such as a clinic on the first Tuesday of every month.",
    course:
      "A multi-week course, fellowship, training program, or series that people enroll in once and attend over a range of dates.",
    none: "Not an event: an article, news item, recording of a past talk, program description, navigation, or contact details.",
  },
);

/** Fields with at most one value: Jev chooses one candidate, or none. */
type SingleField = "titles" | "times" | "rules" | "venues" | "links";

/**
 * A span choice, not a yes/no per candidate: yes/no questions are answered
 * independently, so a tagline ("Free Business Law Advice") scored 0.75 as a
 * title next to the real one at 0.85. A choice makes them compete.
 */
const SINGLE_QUESTIONS = {
  titles: {
    ask: "Which option is the title of the event that `block` describes: the name that sets it apart from the other events on the page?",
    none: "None of these is the event's title.",
  },
  times: {
    ask: "Which option states the time of day the event that `block` describes takes place?",
    none: "None of these is the event's time; they are registration times, office hours, or another event's time.",
  },
  rules: {
    ask: "Which option states the monthly schedule on which the event that `block` describes repeats?",
    none: "None of these is the event's schedule.",
  },
  venues: {
    ask: "Which option is where the event that `block` describes takes place, or the online channel it uses?",
    none: "None of these: they are mailing addresses, the organizer's office, contacts, or another event's place.",
  },
  links: {
    ask: "Which option is this event's own page, where people learn more about it or register?",
    none: "None of these: they are calendars, event lists, newsletters, social profiles, articles, or pages about something else.",
  },
} as const satisfies Record<SingleField, { ask: string; none: string }>;

const SINGLE_FIELDS = [
  "titles",
  "times",
  "rules",
  "venues",
  "links",
] as const satisfies readonly SingleField[];

/** What Jev reads for each option: the parsed text, or the span for times and rules. */
function optionLabels(field: SingleField, candidates: BlockCandidates) {
  switch (field) {
    case "titles":
    case "venues":
    case "links":
      return candidates[field].map((candidate) => candidate.value);
    case "times":
    case "rules":
      return candidates[field].map((candidate) => candidate.span);
  }
}

const DATE_QUESTION = {
  ask: (span: string) =>
    `Does "${span}" state a date on which the event that \`block\` describes takes place?`,
  yes: "The event is held on this date.",
  no: "It is a deadline, a publication date, the span of a multi-week program, or another event's date.",
};

function dateKey(index: number): string {
  return `date_${index}`;
}

type FieldQuestion = ReturnType<typeof spanChoice> | ReturnType<typeof noul>;

/** The request for one block: the kind, a choice per field, a yes/no per date. */
export function blockRequest(
  block: PageBlock,
  candidates: BlockCandidates,
  organization: string,
) {
  const choices = SINGLE_FIELDS.filter(
    (field) => candidates[field].length > 0,
  ).map((field): [string, FieldQuestion] => [
    field,
    spanChoice(
      SINGLE_QUESTIONS[field].ask,
      optionLabels(field, candidates),
      SINGLE_QUESTIONS[field].none,
    ),
  ]);
  const dates = candidates.dates.map(
    (candidate, index): [string, FieldQuestion] => [
      dateKey(index),
      noul(DATE_QUESTION.ask(candidate.span), {
        true: DATE_QUESTION.yes,
        false: DATE_QUESTION.no,
      }),
    ],
  );
  return {
    state: { organization, block: block.text },
    questions: {
      kind: KIND_QUESTION,
      ...Object.fromEntries([...choices, ...dates]),
    },
  };
}

/**
 * A block is read as an event when Jev puts at least this much on single and
 * recurring together. Single-valued fields use SPAN_PICK_RULE; dates take
 * every candidate with a yes of at least its floor. Calibrated on the
 * recorded page fixtures (pnpm events:page-eval).
 */
export const EVENT_BLOCK_GATE = 0.75;

export interface BlockPicks {
  kind: BlockKind;
  /** P(single) + P(recurring). */
  eventProbability: number;
  isEvent: boolean;
  title: Candidate<string> | null;
  dates: Candidate<string>[];
  time: BlockCandidates["times"][number] | null;
  rule: BlockCandidates["rules"][number] | null;
  venue: Candidate<string> | null;
  link: Candidate<string> | null;
}

const KindAnswerSchema = choiceAnswerSchema(BLOCK_KINDS);

/**
 * Turns Jev's answers into picks. Answers may come from the on-disk cache,
 * so each one is parsed, not trusted.
 */
export function blockPicks(
  answers: JevAnswers,
  candidates: BlockCandidates,
): BlockPicks {
  const kind = KindAnswerSchema.parse(answers["kind"]);
  const one = <K extends SingleField>(
    field: K,
  ): BlockCandidates[K][number] | null => {
    if (candidates[field].length === 0) {
      return null;
    }
    const index = pickSpan(answers[field]);
    return index === null ? null : (candidates[field][index] ?? null);
  };
  const eventProbability =
    (kind.probabilities.single ?? 0) + (kind.probabilities.recurring ?? 0);
  return {
    kind: kind.choice,
    eventProbability,
    isEvent: eventProbability >= EVENT_BLOCK_GATE,
    title: one("titles"),
    dates: candidates.dates.filter(
      (_candidate, index) =>
        NoulAnswerSchema.parse(answers[dateKey(index)]).noul >=
        SPAN_PICK_RULE.floor,
    ),
    time: one("times"),
    rule: one("rules"),
    venue: one("venues"),
    link: one("links"),
  };
}
