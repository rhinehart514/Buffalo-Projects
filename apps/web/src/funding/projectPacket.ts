import {
  COMPANY_FACT_HELP,
  type Answer,
  type CompanyFactKey,
  type CompanyFactLine,
  type CompanyFacts,
  type fundingAnswerSchema,
} from "@buffalo/schema";

import type { FundingProgram, FundingRule } from "./contracts";
import {
  FUNDING_FIT_ORDER,
  type FundingAnswers,
  type FundingFit,
  fundingFit,
} from "./fit";

/**
 * A Project's funding packet: one program's stated requirements, each
 * answered from the Project's confirmed company facts or marked missing,
 * beside what its record shows with sources and dates. Any teammate's agent
 * drafts from it; a person sends the application. Nothing here applies,
 * ranks applicants or says more than the program's quote.
 */

export interface PacketEvidence {
  /** What the record shows, in a line: "Site answers", "Deploy: v2 live". */
  readonly what: string;
  readonly detail: string;
  readonly sourceUrl: string | null;
  readonly checkedAt: string;
}

export interface PacketSubmission {
  readonly programId: string;
  readonly at: string;
  /** Who on the project sent it. */
  readonly holderId: string | null;
  readonly receiptUrl: string | null;
}

export interface PacketInput {
  readonly company: {
    readonly facts: CompanyFacts;
    readonly lines: readonly CompanyFactLine[];
  };
  readonly evidence: readonly PacketEvidence[];
  readonly submissions: readonly PacketSubmission[];
  /** YYYY-MM-DD in Buffalo. */
  readonly today: string;
}

/** The question a person answers once, for every program that needs it. */
const QUESTION: Readonly<Record<CompanyFactKey, string>> = {
  place: "Where are you based?",
  founded: "When did you start?",
  team_size: "How many people work on it?",
  raised: "How much have you raised from investors?",
  sector: "What do you make or do?",
  certifications: "Are you MWBE certified?",
};

const RULE_KEY: Readonly<
  Record<Exclude<FundingRule["kind"], "note">, CompanyFactKey>
> = {
  place: "place",
  "max-age": "founded",
  "max-team": "team_size",
  "max-raised": "raised",
  sector: "sector",
  mwbe: "certifications",
  operating: "founded",
};

function monthsBetween(
  from: { year: number; month: number },
  today: string,
): number {
  const [year, month] = today.split("-").map(Number) as [number, number];
  return (year - from.year) * 12 + (month - from.month);
}

/** The age a start date gives, or the ages it leaves possible when a year alone spans two. */
function ageOf(
  founded: CompanyFacts["founded"],
  today: string,
): Pick<FundingAnswers, "age" | "ageIn"> {
  if (!founded) {
    return {};
  }
  if (founded === "not-started") {
    return { age: "not-started" };
  }
  // A year alone could be any of its months that have come.
  const oldest = monthsBetween(
    { year: founded.year, month: founded.month ?? 1 },
    today,
  );
  if (oldest < 0) {
    return { age: "not-started" };
  }
  const newest = Math.max(
    0,
    monthsBetween({ year: founded.year, month: founded.month ?? 12 }, today),
  );
  const bucket = (months: number) =>
    months < 6 ? "under-6m" : months < 48 ? "under-4y" : "4y-plus";
  return bucket(oldest) === bucket(newest)
    ? { age: bucket(oldest) }
    : { ageIn: [bucket(newest), bucket(oldest)] };
}

/** The company facts as the answers `/funding` rules decide on. */
export function fundingAnswersOf(
  facts: CompanyFacts,
  today: string,
): FundingAnswers {
  const answers: FundingAnswers = ageOf(facts.founded, today);
  if (facts.place) {
    answers.place = facts.place;
  }
  const team = facts.teamSize;
  if (team !== undefined) {
    answers.team =
      team <= 5
        ? "up-to-5"
        : team <= 9
          ? "6-9"
          : team <= 100
            ? "10-100"
            : "over-100";
  }
  const raised = facts.raised;
  if (raised !== undefined) {
    answers.raised =
      raised === 0 ? "none" : raised < 2_000_000 ? "under-2m" : "2m-plus";
  }
  if (facts.sector) {
    answers.sector = facts.sector;
  }
  if (facts.certifications) {
    answers.mwbeCertified = facts.certifications.includes("mwbe");
  }
  return answers;
}

export interface MissingFact {
  readonly key: CompanyFactKey;
  readonly question: string;
  /** How a person writes the answer in the brief's Company facts. */
  readonly answerAs: string;
  /** The programs this one answer decides. */
  readonly programs: readonly string[];
}

/** One question and how to write its answer; a year already given needs its month. */
function questionFor(key: CompanyFactKey, answers: FundingAnswers) {
  return {
    key,
    question: QUESTION[key],
    answerAs:
      key === "founded" && answers.ageIn
        ? "founded: YYYY-MM when the company started operating; the year alone doesn't decide this"
        : `${key}: ${COMPANY_FACT_HELP[key]}`,
  };
}

/** The company facts still unanswered for these programs, each with the programs it decides. */
export function missingFor(
  programs: readonly FundingProgram[],
  answers: FundingAnswers,
): MissingFact[] {
  const byKey = new Map<CompanyFactKey, string[]>();
  for (const program of programs) {
    const fit = fundingFit(program, answers);
    program.rules.forEach((rule) => {
      if (rule.kind === "note") {
        return;
      }
      const check = fit.checks.find(
        (c) => c.quote === rule.quote && c.line === rule.line,
      );
      if (check?.state === "unknown") {
        const key = RULE_KEY[rule.kind];
        const list = byKey.get(key) ?? [];
        if (!list.includes(program.id)) {
          list.push(program.id);
        }
        byKey.set(key, list);
      }
    });
  }
  return [...byKey.entries()].map(([key, ids]) => ({
    ...questionFor(key, answers),
    programs: ids,
  }));
}

function companyLines(lines: readonly CompanyFactLine[]) {
  return lines.map(({ key, line }) => ({
    key,
    text: line.text,
    confirmedBy: line.by,
    confirmedAt: line.at,
  }));
}

const HOW =
  "Draft from these answers and the evidence only; never invent one. Ask a person the missing questions once; they write each as a Company facts line on the project. Show the draft to a person; they send it to the program themselves. After they do, record it with buffalo.record kind submission, data { programId, receiptUrl }.";

/** Every open program for this Project, open to it first, with what's still unanswered. */
export function fundingOverview(
  programs: readonly FundingProgram[],
  input: PacketInput,
) {
  const answers = fundingAnswersOf(input.company.facts, input.today);
  const rows = programs
    .map((program, index) => ({
      program,
      fit: fundingFit(program, answers),
      index,
    }))
    .sort(
      (a, b) =>
        FUNDING_FIT_ORDER[a.fit.state] - FUNDING_FIT_ORDER[b.fit.state] ||
        a.index - b.index,
    );
  const overview = {
    company: companyLines(input.company.lines),
    programs: rows.map(({ program, fit }) => ({
      id: program.id,
      name: program.name,
      organizer: program.organizer.name,
      kind: program.kind,
      deadline: program.deadline,
      status: program.status,
      fit: fit.state,
      /** For fit "check": what to read on its page before calling it met. */
      checkFirst:
        fit.state === "check" ? fit.notes.map((note) => note.line) : [],
      sourceUrl: program.sourceUrl,
      checkedAt: program.checkedAt,
      submitted: input.submissions.some((s) => s.programId === program.id),
    })),
    missing: missingFor(
      rows
        .filter((row) => row.fit.state !== "not-for-you")
        .map((row) => row.program),
      answers,
    ),
    next: "Pick one with buffalo.funding programId to get its packet. " + HOW,
  };
  return overview satisfies Answer<typeof fundingAnswerSchema>;
}

/** For fit "check": what to read before drafting, in the page's own words. */
function readFirst(program: FundingProgram, notes: FundingFit["notes"]) {
  const said = notes.map((note) => `"${note.quote}"`).join("; ");
  return said
    ? `Before you draft, read these conditions on ${program.sourceUrl} with a person, since we can't decide them: ${said}. If one rules the company out, stop there.`
    : `Before you draft, read ${program.sourceUrl} with a person: it states no rule we can decide.`;
}

/** One program's packet: each requirement answered or asked, with evidence and prior submissions. */
export function fundingPacket(program: FundingProgram, input: PacketInput) {
  const answers = fundingAnswersOf(input.company.facts, input.today);
  const fit = fundingFit(program, answers);
  const lineOf = new Map(
    input.company.lines.map((entry) => [entry.key, entry.line]),
  );
  const requirements = program.rules
    .filter((rule) => rule.kind !== "note")
    .map((rule, index) => {
      const key = RULE_KEY[rule.kind];
      const check = fit.checks[index]!;
      const line = check.state === "unknown" ? undefined : lineOf.get(key);
      return {
        line: rule.line,
        quote: rule.quote,
        sourceUrl: program.sourceUrl,
        state: check.state,
        answeredBy: line
          ? { key, text: line.text, confirmedBy: line.by, confirmedAt: line.at }
          : null,
        missing: check.state === "unknown" ? questionFor(key, answers) : null,
      };
    });
  const submitted = input.submissions.filter((s) => s.programId === program.id);
  return {
    program: {
      id: program.id,
      name: program.name,
      organizer: program.organizer,
      kind: program.kind,
      summary: program.summary,
      sourceUrl: program.sourceUrl,
      applyUrl: program.applyUrl,
      status: program.status,
      deadline: program.deadline,
      opensAt: program.opensAt,
      checkedAt: program.checkedAt,
    },
    fit: fit.state,
    requirements,
    notes: fit.notes,
    /** What the program's page says, each with its verbatim quote. */
    stated: program.facts,
    /** What the Project's record shows, each with its source and when it was checked. */
    evidence: input.evidence,
    company: companyLines(input.company.lines),
    missing: missingFor([program], answers),
    submitted,
    next:
      submitted.length > 0
        ? `Someone on this project already sent this on ${submitted[0]!.at.slice(0, 10)}. Don't send it again unless a person says to. ${HOW}`
        : fit.state === "not-for-you"
          ? "A stated rule rules this program out for the company as its facts stand. Tell a person which one; don't draft."
          : fit.state === "check"
            ? `${readFirst(program, fit.notes)} ${HOW}`
            : HOW,
  };
}
