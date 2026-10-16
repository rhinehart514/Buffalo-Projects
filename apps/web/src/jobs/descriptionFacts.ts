import { JOB_FACT_RULES, type JobFactRules } from "./decisionGates";
import { descriptionHash, descriptionMarkdown } from "./description";
import type { DescriptionFacts } from "./facts";
import {
  ExperienceSchema,
  JobPaySchema,
  PAY_PERIODS,
  SKILL_REQUIREMENTS,
  type Experience,
  type JobPay,
  type JobSkill,
} from "./schema";
import { JOB_SKILL_VOCABULARY } from "./skills";

import type { ExtractionCache } from "@/services/groundedExtraction";
import type { JevRunner, JevStats } from "@/services/jev";
import {
  dateCandidates,
  moneyCandidates,
  numberCandidates,
  scoreCandidates,
  selectEach,
  selectOne,
  termCandidates,
  yearsCandidates,
  type DateCandidate,
  type MoneyCandidate,
  type Picked,
  type ProposalSpec,
  type ScoredCandidate,
  type TermCandidate,
  type YearsCandidate,
} from "@/services/propose";

/**
 * Description facts by propose-and-pick. Code proposes every money amount,
 * "N years" phrase, vocabulary skill, and calendar date in the posting; Jev
 * answers one yes/no per span (plus a pay period, a location preference, or
 * a skill requirement); the rules in `decisionGates.ts` pick; and code parses
 * each published value from its span. No model writes a value.
 */

const MAX_MARKDOWN_CHARS = 16_000;
/** Skill mentions per posting; a tech posting names 20-30. */
const MAX_SKILL_MENTIONS = 40;

type PayPeriod = (typeof PAY_PERIODS)[number];
type SkillRequirement = (typeof SKILL_REQUIREMENTS)[number];

export interface JobFactsInput {
  title: string;
  /** Where the job is, as the source states it. */
  location: string | null;
  description: string;
  /** Dates without a year resolve to the next such day after this. */
  reference: Date;
}

/** The Markdown every candidate and quote is sliced from. */
export function factsMarkdown(description: string): string {
  return descriptionMarkdown(description).slice(0, MAX_MARKDOWN_CHARS);
}

// ━━━ Candidates ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface PayCandidate extends MoneyCandidate {
  /** "Starting at $19" states a minimum; "up to $30" a maximum. */
  bound: "min" | "max" | null;
  /** The amount sits under a pay field label: "Pay Rate Starting at:". */
  labeled: boolean;
}

const MIN_WORDS = /\b(starting|starts|start|from|minimum|min\.?|at least)\b/;
const MAX_WORDS = /\b(up to|maximum|max\.?)\b/;
/** A field label that names pay and ends where its amount begins. */
const PAY_LABEL =
  /\b(?:pay|salary|wage|wages|compensation|hourly rate)\b[^$\n]{0,40}:$/;
/** Most characters between "Minimum: $25.00" and "Maximum: $37.50". */
const MAX_BOUND_GAP = 120;

function boundOf(text: string): PayCandidate["bound"] {
  return MIN_WORDS.test(text) ? "min" : MAX_WORDS.test(text) ? "max" : null;
}

/**
 * The words an amount follows, back to the previous amount: its own line, or
 * the line above when the amount stands alone ("**Pay Range Minimum:**",
 * then "$25.00").
 */
function labelBefore(markdown: string, from: number, start: number): string {
  const lines = markdown.slice(from, start).split("\n");
  const own = lines.pop() ?? "";
  const label = own.trim()
    ? own
    : ([...lines].reverse().find((line) => line.trim()) ?? "");
  return label
    .replace(/[*_#>|]/g, "")
    .trim()
    .toLowerCase();
}

/**
 * A single amount is a minimum or maximum when words next to it say so:
 * "Starting Pay: $30.15/hour" and "$30.15/hour starting pay" are both minimums.
 * A labeled minimum followed by a labeled maximum ("Pay Range Minimum: $25.00
 * … Pay Range Maximum: $37.50") is one range, so the reader sees it whole.
 */
export function payCandidates(markdown: string): PayCandidate[] {
  const money = moneyCandidates(markdown);
  const read = money.map((candidate, index) => {
    const label = labelBefore(
      markdown,
      Math.max(money[index - 1]?.end ?? 0, candidate.start - MAX_BOUND_GAP),
      candidate.start,
    );
    const near = markdown
      .slice(Math.max(0, candidate.start - 30), candidate.end + 25)
      .split("\n")
      .find((line) => line.includes(candidate.text))
      ?.toLowerCase();
    return {
      start: candidate.start,
      end: candidate.end,
      low: candidate.low,
      high: candidate.high,
      labeled: PAY_LABEL.test(label),
      bound:
        candidate.high !== null
          ? null
          : (boundOf(label) ?? (near === undefined ? null : boundOf(near))),
    };
  });
  const spans: typeof read = [];
  let mergedNext = false;
  for (const [index, low] of read.entries()) {
    if (mergedNext) {
      mergedNext = false;
      continue;
    }
    const high = read[index + 1];
    mergedNext = Boolean(
      high &&
      low.labeled &&
      high.labeled &&
      low.bound === "min" &&
      high.bound === "max" &&
      high.start - low.end <= MAX_BOUND_GAP &&
      low.low <= high.low,
    );
    spans.push(
      mergedNext && high
        ? { ...low, end: high.end, high: high.low, bound: null }
        : low,
    );
  }
  return numberCandidates(markdown, spans);
}

// ━━━ Questions ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const PAY_PERIOD_CHOICE = {
  ask: "what pay period does the posting state or imply for this amount?",
  labels: PAY_PERIODS,
  describe: {
    hour: "Per hour: an hourly rate",
    day: "Per day: a daily rate",
    week: "Per week",
    month: "Per month",
    year: "Per year: an annual salary",
  },
} as const;

const SKILL_REQUIREMENT_CHOICE = {
  ask: "how does the posting ask applicants for it? Its section heading says where it is listed.",
  labels: SKILL_REQUIREMENTS,
  describe: {
    required:
      "Required: listed under requirements or minimum, basic, or required qualifications, or as something applicants must have",
    preferred:
      "Preferred: listed under preferred qualifications, or as preferred, desired, ideal, a plus, or nice to have",
    mentioned:
      "Mentioned: part of the duties or the description of the work, not asked of applicants",
  },
} as const;

export function paySpec(
  input: JobFactsInput,
  candidates: readonly PayCandidate[],
): ProposalSpec<PayCandidate, typeof PAY_PERIODS> {
  return {
    state: { title: input.title, location: input.location },
    candidates,
    is: "is the pay rate or salary offered to the person hired for this job",
    prefer: "applies to this job's location",
    choice: PAY_PERIOD_CHOICE,
  };
}

export function experienceSpec(
  input: JobFactsInput,
  candidates: readonly YearsCandidate[],
): ProposalSpec<YearsCandidate> {
  return {
    state: { title: input.title },
    candidates,
    is: "is a number of years of work experience that applicants for this job are required or preferred to have",
  };
}

export function skillsSpec(
  input: JobFactsInput,
  candidates: readonly TermCandidate[],
): ProposalSpec<TermCandidate, typeof SKILL_REQUIREMENTS> {
  return {
    state: { title: input.title },
    candidates,
    is: "names a skill, tool, technology, license, or certification that this job uses or asks applicants for",
    choice: SKILL_REQUIREMENT_CHOICE,
  };
}

export function deadlineSpec(
  input: JobFactsInput,
  candidates: readonly DateCandidate[],
): ProposalSpec<DateCandidate> {
  return {
    state: { title: input.title },
    candidates,
    is: "is the last day to apply for this job: its application deadline or closing date",
  };
}

// ━━━ Scores ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/** Jev's answers for every proposed span, per field. */
export interface JobFactScores {
  descriptionHash: string;
  pay: ScoredCandidate<PayCandidate, PayPeriod>[];
  experience: ScoredCandidate<YearsCandidate>[];
  skills: ScoredCandidate<TermCandidate, SkillRequirement>[];
  deadline: ScoredCandidate<DateCandidate>[];
}

/**
 * One cached Jev request per field that has candidates. Null when Jev is
 * unavailable and any field has no cached answer.
 */
export async function scoreJobFacts(
  input: JobFactsInput,
  options: { run: JevRunner | null; cache?: ExtractionCache; stats?: JevStats },
): Promise<JobFactScores | null> {
  const markdown = factsMarkdown(input.description);
  const [pay, experience, skills, deadline] = await Promise.all([
    scoreCandidates(paySpec(input, payCandidates(markdown)), options),
    scoreCandidates(experienceSpec(input, yearsCandidates(markdown)), options),
    scoreCandidates(
      skillsSpec(
        input,
        termCandidates(markdown, JOB_SKILL_VOCABULARY, MAX_SKILL_MENTIONS),
      ),
      options,
    ),
    scoreCandidates(
      deadlineSpec(input, dateCandidates(markdown, input.reference)),
      options,
    ),
  ]);
  if (!pay || !experience || !skills || !deadline) {
    return null;
  }
  return {
    descriptionHash: descriptionHash(markdown),
    pay,
    experience,
    skills,
    deadline,
  };
}

// ━━━ Values ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/** Pay outside these bounds is a misread (company revenue, a purchase limit, a typo). */
const PLAUSIBLE_PAY: Record<PayPeriod, readonly [number, number]> = {
  hour: [5, 500],
  day: [40, 5_000],
  week: [200, 20_000],
  month: [800, 100_000],
  year: [10_000, 5_000_000],
};

/**
 * Amounts from the span; the period is Jev's most probable one under which
 * every amount is plausible.
 */
export function payValue(
  scored: ScoredCandidate<PayCandidate, PayPeriod>,
): JobPay | null {
  const { low, high, bound } = scored.candidate;
  const amounts = high === null ? [low] : [low, high];
  const periods = [...PAY_PERIODS].sort(
    (a, b) =>
      (scored.choice?.probabilities[b] ?? 0) -
      (scored.choice?.probabilities[a] ?? 0),
  );
  const period = periods.find((option) =>
    amounts.every(
      (value) =>
        value >= PLAUSIBLE_PAY[option][0] && value <= PLAUSIBLE_PAY[option][1],
    ),
  );
  if (!period || (scored.choice?.probabilities[period] ?? 0) === 0) {
    return null;
  }
  const parsed = JobPaySchema.safeParse({
    min: bound === "max" ? null : low,
    max: high ?? (bound === "min" ? null : low),
    period,
    currency: "USD",
  });
  return parsed.success ? parsed.data : null;
}

export function experienceValue(
  scored: ScoredCandidate<YearsCandidate>,
): Experience | null {
  const parsed = ExperienceSchema.safeParse({
    minYears: scored.candidate.low,
    maxYears: scored.candidate.high,
  });
  return parsed.success ? parsed.data : null;
}

// ━━━ Selection ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const REQUIREMENT_RANK: Record<SkillRequirement, number> = {
  required: 2,
  preferred: 1,
  mentioned: 0,
};

/**
 * One skill per tag from its accepted mentions: the strongest requirement
 * any mention states, quoted from that mention, in document order.
 */
function strongestPerTag(
  accepted: readonly Picked<{ tag: string; requirement: SkillRequirement }>[],
): JobSkill[] {
  const best = new Map<string, (typeof accepted)[number]>();
  for (const mention of accepted) {
    const current = best.get(mention.value.tag);
    if (
      !current ||
      REQUIREMENT_RANK[mention.value.requirement] >
        REQUIREMENT_RANK[current.value.requirement]
    ) {
      best.set(mention.value.tag, mention);
    }
  }
  return [...best.values()]
    .sort((a, b) => a.candidate.start - b.candidate.start)
    .map((mention) => ({
      value: mention.value.tag,
      requirement: mention.value.requirement,
      quote: mention.context,
    }));
}

/** Applies the rules to Jev's answers. Every quote is the span's source line. */
export function selectJobFacts(
  scores: JobFactScores,
  rules: JobFactRules = JOB_FACT_RULES,
): DescriptionFacts {
  const pay = selectOne(scores.pay, rules.pay, payValue);
  // Several accepted spans are alternative paths ("1 year of patient care or
  // 3 years in healthcare"); the fact is the least the posting accepts.
  const [experience] = selectEach(
    scores.experience,
    rules.experience,
    experienceValue,
  ).sort((a, b) => a.value.minYears - b.value.minYears);
  const skills = strongestPerTag(
    selectEach(scores.skills, rules.skills, (scored) =>
      scored.choice
        ? { tag: scored.candidate.tag, requirement: scored.choice.label }
        : null,
    ),
  );
  const deadline = selectOne(
    scores.deadline,
    rules.deadline,
    (scored) => scored.candidate.date,
  );
  return {
    pay: pay
      ? { value: pay.value, quote: pay.context, origin: "description" }
      : null,
    experience: experience
      ? {
          value: experience.value,
          quote: experience.context,
          origin: "description",
        }
      : null,
    deadline: deadline
      ? {
          value: deadline.value,
          quote: deadline.context,
          origin: "description",
        }
      : null,
    skills,
  };
}
