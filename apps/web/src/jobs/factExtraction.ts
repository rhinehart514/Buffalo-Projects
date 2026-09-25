import { createHash } from "node:crypto";

import { z } from "zod";

import type { DescriptionFacts } from "./facts";
import {
  DEGREE_LEVELS,
  DEGREE_REQUIREMENTS,
  DegreeSchema,
  ExperienceSchema,
  FACT_WORK_MODES,
  JobPaySchema,
  PAY_PERIODS,
  SENIORITY_LEVELS,
  SkillTagSchema,
} from "./schema";

import {
  extractFromSource,
  grounded,
  isQuoted,
  type ExtractionCache,
} from "@/services/groundedExtraction";
import type {
  createStructuredResponse,
  TokenUsage,
} from "@/services/openaiClient";
import { htmlToMarkdown } from "@/services/pageText";

/**
 * What the model may claim about one posting. Every value is grounded; code
 * decides which claims survive (see `verifyJobFacts`).
 */
export const JobFactsExtractionSchema = z.object({
  pay: grounded(
    z.object({
      min: z.number().nullable(),
      max: z.number().nullable(),
      period: z.enum(PAY_PERIODS),
    }),
  ).describe("Pay the posting discloses for this role"),
  degree: grounded(
    z.object({
      requirement: z.enum(DEGREE_REQUIREMENTS),
      level: z
        .enum(DEGREE_LEVELS)
        .nullable()
        .describe("The lowest education level the posting names"),
    }),
  ),
  experience: grounded(
    z.object({
      minYears: z.number(),
      maxYears: z.number().nullable(),
    }),
  ).describe("Years of experience the posting asks for"),
  workMode: grounded(z.enum(FACT_WORK_MODES)),
  seniority: grounded(z.enum(SENIORITY_LEVELS)),
  skills: z
    .array(grounded(z.string().describe("Written exactly as in SOURCE")))
    .describe("Concrete skills, tools, technologies, licenses, certifications"),
});
export type JobFactsExtraction = z.infer<typeof JobFactsExtractionSchema>;

export const JOB_FACTS_SCHEMA_NAME = "job_facts_v1";

export const JOB_FACTS_INSTRUCTIONS = `You read one job posting (SOURCE: a TITLE line, then the description in Markdown) and report facts it states.
Rules:
- Only report what SOURCE states. Use null for anything it does not state. Never guess.
- Every value needs a quote: an exact, contiguous copy of the SOURCE text (a phrase or one sentence) that states it.
- pay: only an amount or range disclosed for this role, with its period. Write numbers plainly (85000, 21.5). Ignore bonuses, commissions, benefits, and pay for other roles.
- degree: the education the posting asks for. requirement is "required", "preferred", or "not_required" (the posting says no degree is needed, or that experience can substitute for it). level is the lowest level named.
- experience: the minimum years of experience asked for, and the maximum if a range is given.
- workMode: remote, hybrid, or onsite, only when SOURCE says so.
- seniority: intern, entry, mid, senior, lead, or executive, only when the title or text says so.
- skills: up to 15 concrete skills, tools, technologies, licenses, or certifications, each written exactly as in SOURCE, with a quote that names it. No soft skills such as communication or teamwork.`;

const MAX_SOURCE_CHARS = 16_000;

/** A collected description (HTML, escaped HTML, or text) as Markdown. */
export function descriptionMarkdown(description: string): string {
  const html = /&lt;[a-z]/i.test(description)
    ? description
        .replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">")
        .replace(/&quot;/gi, '"')
        .replace(/&#39;/gi, "'")
        .replace(/&amp;/gi, "&")
    : description;
  return /<[a-z][^>]*>/i.test(html)
    ? htmlToMarkdown(`<main>${html}</main>`, "https://example.invalid/")
    : html.trim();
}

/** The exact text the model reads and every quote is checked against. */
export function jobFactsSource(title: string, description: string): string {
  return `TITLE: ${title.trim()}\n\n${descriptionMarkdown(description)}`.slice(
    0,
    MAX_SOURCE_CHARS,
  );
}

export function descriptionHash(source: string): string {
  return createHash("sha256").update(source).digest("hex");
}

// ━━━ Semantic checks: the quote must say what the value claims ━━━━━━━━━━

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
];

/** Every amount written in the text: "$85,000", "85K", "21.50", "$1.2M". */
export function amountsIn(text: string): number[] {
  const amounts: number[] = [];
  for (const match of text.matchAll(
    /(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*([km])?\b/gi,
  )) {
    const base = Number(match[1]!.replace(/,/g, ""));
    const suffix = match[2]?.toLowerCase();
    amounts.push(
      suffix === "k" ? base * 1_000 : suffix === "m" ? base * 1_000_000 : base,
    );
  }
  return amounts;
}

function namesAmount(amount: number, quote: string): boolean {
  return amountsIn(quote).some((value) => Math.abs(value - amount) < 0.005);
}

function statedPayPeriod(quote: string): JobFactsPayPeriod | null {
  const text = quote.toLowerCase();
  if (/\b(hour|hourly|hr)\b|\/\s*h(ou)?r\b|\bph\b/.test(text)) {
    return "hour";
  }
  if (/\b(year|yearly|annual|annually|annum|yr|salary)\b/.test(text)) {
    return "year";
  }
  if (/\b(month|monthly)\b/.test(text)) {
    return "month";
  }
  if (/\b(week|weekly)\b/.test(text)) {
    return "week";
  }
  if (/\b(day|daily|per diem)\b/.test(text)) {
    return "day";
  }
  return null;
}
type JobFactsPayPeriod = (typeof PAY_PERIODS)[number];

/** Pay outside these bounds is a misread (company revenue, a bonus, a typo). */
const PLAUSIBLE_PAY: Record<JobFactsPayPeriod, readonly [number, number]> = {
  hour: [5, 500],
  day: [40, 5_000],
  week: [200, 20_000],
  month: [800, 100_000],
  year: [10_000, 5_000_000],
};

function payProblem(
  pay: NonNullable<JobFactsExtraction["pay"]["value"]>,
  quote: string,
): string | null {
  const amounts = [pay.min, pay.max].filter(
    (value): value is number => value !== null,
  );
  if (amounts.length === 0) {
    return "pay has no amount";
  }
  const missing = amounts.find((amount) => !namesAmount(amount, quote));
  if (missing !== undefined) {
    return `pay quote does not contain ${missing}`;
  }
  if (!/\$|\busd\b/i.test(quote)) {
    return "pay quote does not state a currency";
  }
  const stated = statedPayPeriod(quote);
  if (stated !== null && stated !== pay.period) {
    return `pay period ${pay.period} contradicts its quote (${stated})`;
  }
  const [low, high] = PLAUSIBLE_PAY[pay.period];
  const implausible = amounts.find((amount) => amount < low || amount > high);
  if (implausible !== undefined) {
    return `pay of ${implausible} per ${pay.period} is implausible`;
  }
  const largest = Math.max(...amounts);
  // An unstated period is only accepted when the amount leaves no doubt.
  if (
    stated === null &&
    !(pay.period === "year" && largest >= 15_000) &&
    !(pay.period === "hour" && largest <= 200)
  ) {
    return `pay quote does not state a period and ${largest} is ambiguous`;
  }
  return null;
}

const PREFERRED_WORDS =
  /\b(prefer|preferred|preferably|desired|desirable|a plus|nice to have|ideally|bonus)\b/i;
const NOT_REQUIRED_WORDS =
  /\b(not required|no (college )?degree|without a degree|not require|equivalent (work |professional |relevant )?experience|in lieu of|or equivalent combination|combination of education and experience)\b/i;
// Bare "MS" or "BA" only count next to "degree" or "in" ("MS Office" is not a degree).
const LEVEL_WORDS: Record<(typeof DEGREE_LEVELS)[number], RegExp> = {
  high_school: /\b(high school|diploma|ged|hse|hsd)\b/i,
  associate: /\bassociate'?s? (degree|of|in)\b|\ba\.a\.s?\.?|\baas\b/i,
  bachelor:
    /\b(bachelor'?s?|undergraduate|four[- ]year|4[- ]year|college degree)\b|\bb\.[sa]\.|\bb[sa]\/b[sa]\b|\bb[sa] (degree|in)\b/i,
  master:
    /\b(master'?s?|mba|graduate degree)\b|\bm\.[sa]\.|\bm[sa] (degree|in)\b/i,
  doctorate: /\b(doctorate|doctoral|ph\.?d|pharm\.?d|dnp)\b|\bm\.d\.|\bj\.d\./i,
};

function mentionsEducation(quote: string): boolean {
  return (
    /\b(degree|college|education)\b/i.test(quote) ||
    Object.values(LEVEL_WORDS).some((words) => words.test(quote))
  );
}

function degreeProblem(
  degree: NonNullable<JobFactsExtraction["degree"]["value"]>,
  quote: string,
): string | null {
  if (!mentionsEducation(quote)) {
    return "degree quote does not mention education";
  }
  if (degree.level !== null && !LEVEL_WORDS[degree.level].test(quote)) {
    return `degree level ${degree.level} is not named in its quote`;
  }
  const notRequired = NOT_REQUIRED_WORDS.test(quote);
  const preferred = PREFERRED_WORDS.test(quote);
  switch (degree.requirement) {
    case "not_required":
      return notRequired
        ? null
        : "degree marked not required but its quote does not say so";
    case "preferred":
      return preferred
        ? null
        : "degree marked preferred but its quote does not say so";
    case "required":
      return notRequired || preferred
        ? "degree marked required but its quote softens it"
        : null;
  }
}

function namesYears(years: number, quote: string): boolean {
  const word = NUMBER_WORDS[years];
  return (
    namesAmount(years, quote) ||
    (word !== undefined && new RegExp(`\\b${word}\\b`, "i").test(quote))
  );
}

function experienceProblem(
  experience: NonNullable<JobFactsExtraction["experience"]["value"]>,
  quote: string,
): string | null {
  if (!/\b(years?|yrs?)\b/i.test(quote)) {
    return "experience quote does not mention years";
  }
  if (!namesYears(experience.minYears, quote)) {
    return `experience quote does not contain ${experience.minYears}`;
  }
  if (experience.maxYears !== null && !namesYears(experience.maxYears, quote)) {
    return `experience quote does not contain ${experience.maxYears}`;
  }
  return null;
}

const WORK_MODE_WORDS: Record<(typeof FACT_WORK_MODES)[number], RegExp> = {
  remote: /\b(remote|remotely|work from home|wfh|telecommut\w*)\b/i,
  hybrid: /\bhybrid\b/i,
  onsite: /\b(on-?site|in-?person|in the office|in office|on location)\b/i,
};

function workModeProblem(
  mode: (typeof FACT_WORK_MODES)[number],
  quote: string,
): string | null {
  if (!WORK_MODE_WORDS[mode].test(quote)) {
    return `work mode ${mode} is not named in its quote`;
  }
  if (mode === "remote" && /\b(not|no|non)[- ]remote\b/i.test(quote)) {
    return "work mode remote contradicts its quote";
  }
  return null;
}

const SENIORITY_WORDS: Record<(typeof SENIORITY_LEVELS)[number], RegExp> = {
  intern: /\b(intern|internship|co-?op)\b/i,
  entry:
    /\b(entry[- ]level|junior|jr\.?|new grad\w*|recent graduate|trainee|apprentice\w*|no experience)\b/i,
  mid: /\b(mid[- ]level|intermediate)\b|\b(ii|iii)\b/i,
  senior: /\b(senior|sr\.?)\b/i,
  lead: /\b(lead|principal|staff|manager|supervisor)\b/i,
  executive:
    /\b(director|vice president|vp|chief|head of|president|executive)\b/i,
};

// ━━━ Verification ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface VerifiedJobFacts {
  facts: DescriptionFacts;
  /** One readable reason per claim code refused. */
  rejected: string[];
}

/**
 * Keeps only claims whose quote is on the page and actually says the value.
 * The model reads; this function decides.
 */
export function verifyJobFacts(
  output: JobFactsExtraction,
  source: string,
): VerifiedJobFacts {
  const rejected: string[] = [];
  function check<T>(
    name: string,
    field: { value: T | null; quote: string | null },
    problem: (value: T, quote: string) => string | null,
    schema: z.ZodType<T>,
  ): { value: T; quote: string; origin: "description" } | null {
    if (field.value === null) {
      return null;
    }
    if (field.quote === null || !isQuoted(field.quote, source)) {
      rejected.push(`${name}: quote is not in the posting`);
      return null;
    }
    const parsed = schema.safeParse(field.value);
    if (!parsed.success) {
      rejected.push(`${name}: ${parsed.error.issues[0]?.message ?? "invalid"}`);
      return null;
    }
    const reason = problem(parsed.data, field.quote);
    if (reason !== null) {
      rejected.push(`${name}: ${reason}`);
      return null;
    }
    return { value: parsed.data, quote: field.quote, origin: "description" };
  }

  const payField = check(
    "pay",
    output.pay,
    payProblem,
    z.object({
      min: z.number().nullable(),
      max: z.number().nullable(),
      period: z.enum(PAY_PERIODS),
    }),
  );
  const pay = payField
    ? JobPaySchema.safeParse({ ...payField.value, currency: "USD" })
    : null;
  if (pay && !pay.success) {
    rejected.push(`pay: ${pay.error.issues[0]?.message ?? "invalid"}`);
  }

  const degree = check("degree", output.degree, degreeProblem, DegreeSchema);
  const experience = check(
    "experience",
    output.experience,
    experienceProblem,
    ExperienceSchema,
  );
  const workMode = check(
    "workMode",
    output.workMode,
    workModeProblem,
    z.enum(FACT_WORK_MODES),
  );
  const seniority = check(
    "seniority",
    output.seniority,
    (level, quote) =>
      SENIORITY_WORDS[level].test(quote)
        ? null
        : `seniority ${level} is not named in its quote`,
    z.enum(SENIORITY_LEVELS),
  );

  const skills: DescriptionFacts["skills"] = [];
  for (const skill of output.skills) {
    const tag = skill.value?.trim().toLowerCase().replace(/\s+/g, " ") ?? "";
    if (skill.value === null) {
      continue;
    }
    if (skill.quote === null || !isQuoted(skill.quote, source)) {
      rejected.push(`skill ${skill.value}: quote is not in the posting`);
    } else if (!isQuoted(skill.value, skill.quote)) {
      rejected.push(`skill ${skill.value}: not named in its quote`);
    } else if (!SkillTagSchema.safeParse(tag).success) {
      rejected.push(`skill ${skill.value}: not a usable tag`);
    } else if (!skills.some((existing) => existing.value === tag)) {
      skills.push({ value: tag, quote: skill.quote });
    }
  }

  return {
    facts: {
      pay:
        payField && pay?.success
          ? { value: pay.data, quote: payField.quote, origin: "description" }
          : null,
      degree,
      experience,
      workMode,
      seniority,
      skills: skills.slice(0, 20),
    },
    rejected,
  };
}

export interface JobFactsExtractionResult extends VerifiedJobFacts {
  /** The model's answer before verification, for evaluation. */
  output: JobFactsExtraction;
  descriptionHash: string;
  cached: boolean;
  usage: TokenUsage | null;
}

export async function extractJobFacts(input: {
  title: string;
  description: string;
  url: string;
  cache?: ExtractionCache;
  create?: typeof createStructuredResponse;
}): Promise<JobFactsExtractionResult> {
  const source = jobFactsSource(input.title, input.description);
  const { output, cached, usage } = await extractFromSource({
    schema: JobFactsExtractionSchema,
    schemaName: JOB_FACTS_SCHEMA_NAME,
    instructions: JOB_FACTS_INSTRUCTIONS,
    source,
    sourceUrl: input.url,
    maxOutputTokens: 2_000,
    cache: input.cache,
    create: input.create,
  });
  return {
    ...verifyJobFacts(output, source),
    output,
    descriptionHash: descriptionHash(source),
    cached,
    usage,
  };
}
