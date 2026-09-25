// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// PROPOSE AND PICK
// Code proposes candidate spans from a text; Jev picks among them. Jev cannot
// write or quote, so every value that reaches a record is parsed by code from
// an exact span of the source. Generators find the spans, `scoreCandidates`
// asks Jev one yes/no question per span (plus an optional preference and an
// optional typed choice), and a typed selection rule decides what publishes.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import type { JsonValue, Questions } from "@typesafe-ai/sdk";
import * as chrono from "chrono-node";
import { z } from "zod";

import type { ExtractionCache } from "./groundedExtraction";
import {
  choiceAnswerSchema,
  choiceFromEnum,
  decide,
  noul,
  NoulAnswerSchema,
  type JevRunner,
  type JevStats,
} from "./jev";

/** A span of the source. `text` and `context` are exact slices of it. */
export interface Candidate {
  /** "c1", "c2", ... in document order; the key Jev answers under. */
  id: string;
  text: string;
  start: number;
  end: number;
  /** The line around the span, cut to a window; what Jev and readers see. */
  context: string;
  /** The nearest heading above the span ("Preferred Qualifications:"), or null. */
  section: string | null;
}

interface Span {
  start: number;
  end: number;
}

const CONTEXT_CHARS = 240;
/** A line shorter than this ("$27.20") also shows the lines above it ("Salary Starting Rate:"). */
const SHORT_LINE = 80;
export const MAX_CANDIDATES = 24;

// A whole line that is a Markdown heading, fully bold, or a short label ending in ":".
const HEADING =
  /^\s*(?:#{1,6}\s+\S.*|\*\*[^*\n]{2,80}\*\*\s*:?|[A-Z][^\n.]{1,60}:)\s*$/;

/**
 * The source line holding the span, cut to about `CONTEXT_CHARS` around it
 * at word boundaries, plus the non-empty lines above it (up to and including
 * a heading) when the line alone is too short to say what the span is.
 * Always an exact slice of `source`.
 */
export function contextOf(source: string, span: Span): string {
  let lineStart = source.lastIndexOf("\n", span.start - 1) + 1;
  const newline = source.indexOf("\n", span.end);
  const lineEnd = newline === -1 ? source.length : newline;
  let added = 0;
  while (lineEnd - lineStart < SHORT_LINE && lineStart > 0 && added < 2) {
    const above = source.slice(0, lineStart).trimEnd();
    if (above.length === 0) {
      break;
    }
    lineStart = above.lastIndexOf("\n") + 1;
    added += 1;
    if (HEADING.test(above.slice(lineStart))) {
      break;
    }
  }
  const room = Math.max(0, CONTEXT_CHARS - (span.end - span.start));
  let from = Math.max(lineStart, span.start - Math.ceil(room / 2));
  let to = Math.min(lineEnd, span.end + Math.floor(room / 2));
  if (from > lineStart) {
    const space = source.indexOf(" ", from);
    from = space !== -1 && space < span.start ? space + 1 : from;
  }
  if (to < lineEnd) {
    const space = source.lastIndexOf(" ", to);
    to = space > span.end ? space : to;
  }
  return source.slice(from, to).trim();
}

/** The nearest heading line above the span's line, as an exact slice, or null. */
export function sectionOf(source: string, start: number): string | null {
  let lineStart = source.lastIndexOf("\n", start - 1) + 1;
  while (lineStart > 0) {
    const previousStart = source.lastIndexOf("\n", lineStart - 2) + 1;
    const line = source.slice(previousStart, lineStart - 1);
    if (HEADING.test(line)) {
      return line.trim();
    }
    lineStart = previousStart;
  }
  return null;
}

/**
 * Orders spans by position, drops any that overlap an earlier one, keeps the
 * first `limit`, and numbers them.
 */
export function numberCandidates<M extends object>(
  source: string,
  spans: readonly (Span & M)[],
  limit = MAX_CANDIDATES,
): (Candidate & M)[] {
  const kept: (Span & M)[] = [];
  for (const span of [...spans].sort((a, b) => a.start - b.start)) {
    const last = kept.at(-1);
    if (!last || span.start >= last.end) {
      kept.push(span);
    }
  }
  return kept.slice(0, limit).map((span, index) => ({
    ...span,
    id: `c${index + 1}`,
    text: source.slice(span.start, span.end),
    context: contextOf(source, span),
    section: sectionOf(source, span.start),
  }));
}

// ━━━ Money ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const AMOUNT = String.raw`(\d{1,3}(?:,\d{3})+|\d+)(\.\d{1,2})?\s?(k|K|million|billion|M|B)?\b`;
// The upper bound may drop its "$" ("$136,000-170,000"), and a unit may sit
// between the bounds ("$55/hour - $65/hour").
const UNIT = String.raw`(?:\s*(?:\/|per)\s*(?:hour|hr|year|yr|week|month))?`;
const MONEY = new RegExp(
  String.raw`\$\s?${AMOUNT}(?:${UNIT}\s*(?:-|–|—|to|and)\s*\$?\s?${AMOUNT})?`,
  "g",
);

const SCALE: Record<string, number> = {
  k: 1_000,
  m: 1_000_000,
  million: 1_000_000,
  b: 1_000_000_000,
  billion: 1_000_000_000,
};

function amount(
  digits: string | undefined,
  cents: string | undefined,
  scale: string | undefined,
): number | null {
  if (digits === undefined) {
    return null;
  }
  const base = Number(`${digits.replace(/,/g, "")}${cents ?? ""}`);
  return base * (scale ? (SCALE[scale.toLowerCase()] ?? 1) : 1);
}

export interface MoneyCandidate extends Candidate {
  low: number;
  /** Null for a single amount. */
  high: number | null;
}

/** Every dollar amount or range: "$21.50 - $22.50", "$136,000-170,000", "$5.9 billion". */
export function moneyCandidates(
  source: string,
  limit = MAX_CANDIDATES,
): MoneyCandidate[] {
  const spans: (Span & { low: number; high: number | null })[] = [];
  for (const match of source.matchAll(MONEY)) {
    const low = amount(match[1], match[2], match[3]);
    if (low === null) {
      continue;
    }
    const high = amount(match[4], match[5], match[6] ?? match[3]);
    spans.push({
      start: match.index,
      end: match.index + match[0].trimEnd().length,
      low,
      high,
    });
  }
  return numberCandidates(source, spans, limit);
}

// ━━━ Years ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const NUMBER_WORDS = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
  "twenty",
] as const;

const NUMBER = String.raw`(\d{1,2}(?:\.\d)?|${NUMBER_WORDS.join("|")})(?:\s*\((\d{1,2})\))?`;
// "3+ years", "2 to 3 years", "Four (4) years", "5 or more years", "1-2 yrs".
// "4-year degree" does not match: the number must be followed by a space.
const YEARS = new RegExp(
  String.raw`\b${NUMBER}\s*\+?(?:\s*(?:-|–|to)\s*${NUMBER})?\s*\+?\s*(?:or more\s+|plus\s+)?(?:full[- ]time\s+)?(?:years?|yrs?)\b(?!-)`,
  "gi",
);

function yearsValue(word: string | undefined, digits: string | undefined) {
  if (digits !== undefined) {
    return Number(digits);
  }
  if (word === undefined) {
    return null;
  }
  const index = (NUMBER_WORDS as readonly string[]).indexOf(word.toLowerCase());
  return index === -1 ? Number(word) : index;
}

export interface YearsCandidate extends Candidate {
  low: number;
  /** Null unless the span is a range. */
  high: number | null;
}

/** Every "N years" phrase, including decoys such as "over 100 years" or "18 years of age". */
export function yearsCandidates(
  source: string,
  limit = MAX_CANDIDATES,
): YearsCandidate[] {
  const spans: (Span & { low: number; high: number | null })[] = [];
  for (const match of source.matchAll(YEARS)) {
    const low = yearsValue(match[1], match[2]);
    if (low === null || Number.isNaN(low)) {
      continue;
    }
    const high = yearsValue(match[3], match[4]);
    spans.push({
      start: match.index,
      end: match.index + match[0].length,
      low,
      high: high !== null && !Number.isNaN(high) ? high : null,
    });
  }
  return numberCandidates(source, spans, limit);
}

// ━━━ Vocabulary terms ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface VocabularyTerm {
  /** The tag published when this term is picked. */
  tag: string;
  /** Matches the term as written. */
  pattern: RegExp;
}

export interface TermCandidate extends Candidate {
  tag: string;
}

/**
 * Every mention of every vocabulary term. A term can be required in one line
 * and only mentioned in another, so each mention is its own candidate.
 */
export function termCandidates(
  source: string,
  vocabulary: readonly VocabularyTerm[],
  limit = MAX_CANDIDATES,
): TermCandidate[] {
  const spans: (Span & { tag: string })[] = [];
  for (const term of vocabulary) {
    const global = new RegExp(term.pattern.source, `${term.pattern.flags}g`);
    for (const match of source.matchAll(global)) {
      spans.push({
        start: match.index,
        end: match.index + match[0].length,
        tag: term.tag,
      });
    }
  }
  // Longer terms first so "github actions" wins over "github" at one spot.
  spans.sort((a, b) => b.end - b.start - (a.end - a.start));
  const disjoint: typeof spans = [];
  for (const span of spans) {
    if (
      !disjoint.some((kept) => span.start < kept.end && kept.start < span.end)
    ) {
      disjoint.push(span);
    }
  }
  return numberCandidates(source, disjoint, limit);
}

// ━━━ Dates ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface DateCandidate extends Candidate {
  /** The calendar date the phrase names, as YYYY-MM-DD. */
  date: string;
}

function isoDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

// A calendar date names its month, or is fully numeric: "Oct. 1st",
// "10/31/2026", "2026-10-05" ("24/7" is not a date).
// Relative phrases ("within 10 days", "the day before") are not candidates.
const NAMES_MONTH =
  /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\b|\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}|\d{4}-\d{2}-\d{2}/i;

/**
 * Every phrase naming a calendar day ("October 15, 2026", "10/15/26").
 * A phrase without a year takes the next such day after `reference`.
 */
export function dateCandidates(
  source: string,
  reference: Date,
  limit = MAX_CANDIDATES,
): DateCandidate[] {
  const spans: (Span & { date: string })[] = [];
  for (const result of chrono.strict.parse(source, reference, {
    forwardDate: true,
  })) {
    const { start } = result;
    if (
      !start.isCertain("day") ||
      !start.isCertain("month") ||
      !NAMES_MONTH.test(result.text)
    ) {
      continue;
    }
    spans.push({
      start: result.index,
      end: result.index + result.text.length,
      date: isoDate(start.get("year")!, start.get("month")!, start.get("day")!),
    });
  }
  return numberCandidates(source, spans, limit);
}

// ━━━ Asking Jev ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/** A typed question asked about every candidate, e.g. its pay period. */
export interface CandidateChoice<L extends readonly [string, ...string[]]> {
  /** Completes "Candidate c1 ("$16.00"): ...". */
  ask: string;
  labels: L;
  describe: { readonly [K in L[number]]: string };
}

export interface ProposalSpec<
  C extends Candidate,
  L extends readonly [string, ...string[]] = readonly [string, ...string[]],
> {
  /** What Jev reads besides the candidates, e.g. the job title and location. */
  state: { [key: string]: JsonValue };
  candidates: readonly C[];
  /** Completes "Candidate c1 ("$16.00") ...": the yes/no that decides. */
  is: string;
  /** Completes the same sentence: a yes/no that breaks ties between accepted candidates. */
  prefer?: string;
  choice?: CandidateChoice<L>;
}

export interface ScoredCandidate<
  C extends Candidate,
  L extends string = string,
> {
  candidate: C;
  /** Jev's probability that the candidate is what `is` asks for. */
  probability: number;
  /** Probability for `prefer`, or null when not asked. */
  preferred: number | null;
  choice: {
    label: L;
    confidence: number;
    probabilities: Partial<Record<L, number>>;
  } | null;
}

function quoted(candidate: Candidate): string {
  return `Candidate ${candidate.id} ("${candidate.text.replace(/\s+/g, " ")}")`;
}

/** The Jev request for a spec: one state, up to three questions per candidate. */
export function proposalRequest<
  C extends Candidate,
  L extends readonly [string, ...string[]],
>(spec: ProposalSpec<C, L>) {
  const questions: Questions = {};
  for (const candidate of spec.candidates) {
    questions[candidate.id] = noul(`${quoted(candidate)} ${spec.is}`);
    if (spec.prefer) {
      questions[`${candidate.id}_prefer`] = noul(
        `${quoted(candidate)} ${spec.prefer}`,
      );
    }
    if (spec.choice) {
      questions[`${candidate.id}_choice`] = choiceFromEnum(
        `${quoted(candidate)}: ${spec.choice.ask}`,
        spec.choice.labels,
        spec.choice.describe,
      );
    }
  }
  return {
    state: {
      ...spec.state,
      candidates: Object.fromEntries(
        spec.candidates.map((candidate) => [
          candidate.id,
          candidate.section
            ? { section: candidate.section, text: candidate.context }
            : candidate.context,
        ]),
      ),
    },
    questions,
  };
}

/**
 * Asks Jev about every candidate in one request (cached through `decide`).
 * No candidates means no call and an empty list; no runner and nothing cached
 * means null.
 */
export async function scoreCandidates<
  C extends Candidate,
  L extends readonly [string, ...string[]],
>(
  spec: ProposalSpec<C, L>,
  options: { run: JevRunner | null; cache?: ExtractionCache; stats?: JevStats },
): Promise<ScoredCandidate<C, L[number]>[] | null> {
  if (spec.candidates.length === 0) {
    return [];
  }
  const answers = (await decide(proposalRequest(spec), options)) as Record<
    string,
    unknown
  > | null;
  if (answers === null) {
    return null;
  }
  const choiceSchema = spec.choice
    ? choiceAnswerSchema(spec.choice.labels)
    : null;
  return spec.candidates.map((candidate) => {
    const is = NoulAnswerSchema.parse(answers[candidate.id]);
    const prefer = spec.prefer
      ? NoulAnswerSchema.parse(answers[`${candidate.id}_prefer`])
      : null;
    const choice = choiceSchema
      ? choiceSchema.parse(answers[`${candidate.id}_choice`])
      : null;
    return {
      candidate,
      probability: is.noul,
      preferred: prefer?.noul ?? null,
      choice: choice
        ? {
            label: choice.choice as L[number],
            confidence: choice.confidence,
            probabilities: choice.probabilities as Partial<
              Record<L[number], number>
            >,
          }
        : null,
    };
  });
}

// ━━━ Picking ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * Decides from Jev's probabilities. The winner must reach `floor` and lead
 * every candidate with a different value by at least `margin`. Absolute
 * probabilities drop when several candidates are plausible, so the margin,
 * not a fixed cutoff, is what separates a pick from a guess.
 */
export const SelectionRuleSchema = z.strictObject({
  floor: z.number().min(0).max(1),
  margin: z.number().min(0).max(1),
});
export type SelectionRule = z.infer<typeof SelectionRuleSchema>;

/** A preference counts when its probability is at least this. */
export const PREFERRED = 0.5;

export interface Picked<V, C extends Candidate = Candidate> {
  value: V;
  /** The exact source span the value was parsed from. */
  quote: string;
  /** The exact source line around it. */
  context: string;
  confidence: number;
  candidate: C;
  /** Every other candidate that parsed, best first. */
  alternatives: { text: string; probability: number }[];
}

interface Valued<V, C extends Candidate, L extends string> {
  scored: ScoredCandidate<C, L>;
  value: V;
  key: string;
}

function valued<V, C extends Candidate, L extends string>(
  scored: readonly ScoredCandidate<C, L>[],
  valueOf: (scored: ScoredCandidate<C, L>) => V | null,
): Valued<V, C, L>[] {
  return scored
    .map((entry) => ({ scored: entry, value: valueOf(entry) }))
    .filter(
      (entry): entry is { scored: ScoredCandidate<C, L>; value: V } =>
        entry.value !== null,
    )
    .map((entry) => ({ ...entry, key: JSON.stringify(entry.value) }))
    .sort((a, b) => b.scored.probability - a.scored.probability);
}

function picked<V, C extends Candidate, L extends string>(
  winner: Valued<V, C, L>,
  all: readonly Valued<V, C, L>[],
): Picked<V, C> {
  return {
    value: winner.value,
    quote: winner.scored.candidate.text,
    context: winner.scored.candidate.context,
    confidence: winner.scored.probability,
    candidate: winner.scored.candidate,
    alternatives: all
      .filter((entry) => entry !== winner)
      .map((entry) => ({
        text: entry.scored.candidate.text,
        probability: entry.scored.probability,
      })),
  };
}

/**
 * The single best candidate under `rule`, or null. Candidates `valueOf`
 * cannot parse are ignored. When a preference was asked and some accepted
 * candidate has it, only preferred candidates compete; candidates that parse
 * to the same value do not count against each other.
 */
export function selectOne<V, C extends Candidate, L extends string>(
  scored: readonly ScoredCandidate<C, L>[],
  rule: SelectionRule,
  valueOf: (scored: ScoredCandidate<C, L>) => V | null,
): Picked<V, C> | null {
  const all = valued(scored, valueOf);
  const preferred = all.filter(
    (entry) =>
      entry.scored.probability >= rule.floor &&
      (entry.scored.preferred ?? 0) >= PREFERRED,
  );
  const pool = preferred.length > 0 ? preferred : all;
  const [winner] = pool;
  if (!winner || winner.scored.probability < rule.floor) {
    return null;
  }
  const rival = pool.find((entry) => entry.key !== winner.key);
  if (
    rival &&
    winner.scored.probability - rival.scored.probability < rule.margin
  ) {
    return null;
  }
  return picked(winner, all);
}

/** Every candidate at or above `rule.floor`, one per value, best first. */
export function selectEach<V, C extends Candidate, L extends string>(
  scored: readonly ScoredCandidate<C, L>[],
  rule: Pick<SelectionRule, "floor">,
  valueOf: (scored: ScoredCandidate<C, L>) => V | null,
): Picked<V, C>[] {
  const all = valued(scored, valueOf);
  const seen = new Set<string>();
  const accepted: Picked<V, C>[] = [];
  for (const entry of all) {
    if (entry.scored.probability >= rule.floor && !seen.has(entry.key)) {
      seen.add(entry.key);
      accepted.push(picked(entry, all));
    }
  }
  return accepted;
}

/** Asks Jev and applies `selectOne`; null when nothing clears the rule or Jev is unavailable. */
export async function pick<
  V,
  C extends Candidate,
  L extends readonly [string, ...string[]],
>(
  spec: ProposalSpec<C, L>,
  rule: SelectionRule,
  valueOf: (scored: ScoredCandidate<C, L[number]>) => V | null,
  options: { run: JevRunner | null; cache?: ExtractionCache; stats?: JevStats },
): Promise<Picked<V, C> | null> {
  const scored = await scoreCandidates(spec, options);
  return scored === null ? null : selectOne(scored, rule, valueOf);
}
