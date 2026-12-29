import { cappedLimit, searchJobsMcpInputSchema } from "@buffalo/schema";
import { z } from "zod";

import {
  JOB_SECTORS,
  JOB_WORK_MODES,
  getPublishedJobById,
  listPublishedJobSources,
  searchJobs,
  type JobSearchQuery,
  type SnapshotOptions,
} from "./jobSearchService";

import { shiftsIn, townIn } from "@/intent/said";
import {
  PublicCompensationSchema,
  PublicJobSchema,
  PublicJobSourceSchema,
  type PublicJob,
} from "@/jobs/publicJobSchema";
import {
  JOB_REPORT_NOTE_MAX,
  JobReportReasonSchema,
} from "@/jobs/reports/schema";
import { JobsSnapshotCoverageSchema, SHIFTS } from "@/jobs/schema";
import { InvalidCursorError } from "@/jobs/searchHelpers";
import { CannotCall } from "@/kernel/contract";
import { agentPageUrl } from "@/lib/publicPages";
import { closestWords } from "@/lib/wordMatch";
import { listWnyMunicipalities } from "@/places/wnyMunicipalities";
import {
  pageSourceRuns,
  SourceLedgerRunSchema,
  SourcePageCursorSchema,
  SourcePageSchema,
} from "@/publicData/sourceLedger";
import { SourceQualitySchema } from "@/reports/sourceScorecard";
import { describeIntent } from "@/search/publicSearch";
import {
  interpretPublicSearchQuery,
  publicSearchJev,
  type PublicSearchJev,
} from "@/search/publicSearchJev";
import type { PublicSearchIntent } from "@/search/searchContract";
import { PublicSearchModeSchema } from "@/search/searchContract";

export type SearchJobsMcpInput = z.infer<typeof searchJobsMcpInputSchema>;

/** The filters a plain-language query was interpreted into, as input fields. */
export const InterpretedJobFiltersSchema = searchJobsMcpInputSchema
  .pick({
    location: true,
    sector: true,
    workMode: true,
    techOnly: true,
    opportunityKind: true,
    employmentType: true,
    minAnnualPay: true,
    payDisclosed: true,
    noDegreeRequired: true,
    newSince: true,
    shift: true,
  })
  .extend({
    withoutShifts: z
      .array(z.enum(SHIFTS))
      .optional()
      .describe(
        "Shifts they said they can't work. A posting that doesn't state its hours stays, so say to ask.",
      ),
    words: z
      .string()
      .optional()
      .describe(
        "Words from the query that a title, employer, place, skill, license or occupation must contain.",
      ),
  });
export type InterpretedJobFilters = z.infer<typeof InterpretedJobFiltersSchema>;

const interpretedQuerySchema = z
  .object({
    mode: PublicSearchModeSchema,
    interpretation: z.string(),
    filters: InterpretedJobFiltersSchema,
    relaxed: z
      .object({
        droppedWords: z.string(),
        keptWords: z.string().optional(),
        note: z.string(),
      })
      .optional()
      .describe(
        "Present when no posting contained every one of `filters.words`: the search ran again without `droppedWords`, keeping `keptWords` and every other filter, and `jobs` are those results.",
      ),
    notApplied: z
      .array(
        z.object({
          asked: z.string(),
          filter: z.string(),
          matching: z.number().int().min(0),
          note: z.string(),
        }),
      )
      .optional()
      .describe(
        "Something the query asked for that was read as a preference and did not narrow `jobs`: the explicit `filter` that applies it, and how many of these postings it would keep.",
      ),
  })
  .nullable()
  .describe(
    "How `query` was understood: jev when TypeSafe's Jev interpreted it, local for the deterministic parser alone. Null without a query.",
  );

export const getJobMcpInputSchema = z
  .object({
    id: z.string().min(1).max(512).describe("jobs[].id"),
  })
  .strict();

/**
 * Pay for an agent: the source text always, numbers only when the posting
 * disclosed them, so an uncertain parse is never presented as fact.
 */
const AgentCompensationSchema = PublicCompensationSchema.pick({
  currency: true,
  min: true,
  max: true,
  period: true,
  provenance: true,
}).extend({ display: PublicCompensationSchema.shape.original });

/**
 * The /schemas/job.json record narrowed to decision facts: no imagery or
 * internal ids. Every field keeps its public-contract type.
 */
export const AgentJobSchema = PublicJobSchema.pick({
  id: true,
  title: true,
  employer: true,
  location: true,
  opportunityKind: true,
  sector: true,
  workMode: true,
  employmentType: true,
  facts: true,
  attributes: true,
  firstSeenAt: true,
  postedAt: true,
  deadline: true,
  checkedAt: true,
  freshness: true,
  applicationUrl: true,
}).extend({
  url: z
    .url()
    .describe(
      "Buffalo Projects page for the opening, to link beside applicationUrl.",
    ),
  compensation: AgentCompensationSchema,
  source: PublicJobSourceSchema.pick({
    organization: true,
    sourceUrl: true,
    sourceTier: true,
    verifiedAt: true,
  }),
});

export type AgentJob = z.infer<typeof AgentJobSchema>;

const jobsGuidanceSchema = z.object({
  applicationAuthority: z.string(),
  sourceAuthority: z.string(),
  privacy: z.string(),
});

const count = z.number().int().min(0);

/** A search result job: facts only with `detail: "full"`. */
const AgentJobListItemSchema = AgentJobSchema.extend({
  facts: AgentJobSchema.shape.facts
    .optional()
    .describe(
      'Only with detail: "full". Missing means not requested, never that the posting is silent; get_job returns them for one job.',
    ),
});

const noMatchSchema = z
  .object({
    without: z.array(
      z.object({ filter: z.string(), matching: z.number().int().min(1) }),
    ),
    note: z.string(),
  })
  .optional()
  .describe(
    "Present when nothing matched every filter: each filter that, dropped by itself, leaves postings, with how many. Search again without one of them. Empty `without` means no single filter explains it.",
  );

export const searchJobsMcpOutputSchema = z.object({
  interpreted: interpretedQuerySchema,
  noMatch: noMatchSchema,
  jobs: z.array(AgentJobListItemSchema),
  pagination: z.object({
    limit: z.number().int().min(1),
    cursor: z.literal("provided").nullable(),
    nextCursor: z.string().nullable(),
    hasMore: z.boolean(),
    totalMatching: count,
  }),
  employers: z
    .array(
      z.object({
        employer: z.string(),
        openings: count,
        url: z.string(),
      }),
    )
    .describe(
      "Who is hiring most: the ten employers with the most matching postings across all pages, each with its jobs page.",
    ),
  coverage: z
    .object({
      checkedAt: z.string(),
      cacheReadStatus: z.literal("not-applicable").optional(),
      cacheError: z.null().optional(),
      cacheDocumentsRead: count.optional(),
      healthySourceCount: count,
      quarantinedSourceCount: count.optional(),
      failedSourceCount: count,
      staleSourceCount: count,
      evidenceStatus: z.enum(["current", "partial", "expired", "empty"]),
      expiredPostingCount: count.optional(),
      seedPostingCount: count.optional(),
      cachedPostingCount: count.optional(),
      activePostingCount: count,
      matchingPostingCount: count,
      returnedPostingCount: count,
    })
    .describe("What was read and when."),
  unreadSources: z
    .array(
      z.object({
        organization: z.string(),
        status: z.enum(["failed", "retained"]),
        lastSuccessfulAt: z.string().nullable(),
        reason: z
          .string()
          .nullable()
          .optional()
          .describe(
            'Why the latest read failed. Left out with coverageDetail "compact"; list_job_sources has it.',
          ),
      }),
    )
    .describe(
      'Sources named by `employer` or `query` whose latest read failed; unreadSourcesMore counts any left out. "failed": none of their openings are listed, so zero means not read, not no openings: send the person to its own careers site. "retained": listings are from lastSuccessfulAt.',
    ),
  unreadSourcesMore: z.number().int().min(1).optional(),
  guidance: jobsGuidanceSchema,
});

export const getJobMcpOutputSchema = z.object({
  job: AgentJobSchema.nullable(),
  guidance: jobsGuidanceSchema,
});

export const listJobSourcesMcpInputSchema = z
  .object({
    detail: z
      .enum(["summary", "full"])
      .default("summary")
      .describe(
        "full adds how often its postings state pay, work mode, type and date, and its last accuracy audit.",
      ),
    limit: cappedLimit(150, 50).describe("Default 50, most 150."),
    cursor: SourcePageCursorSchema.optional(),
  })
  .strict();

export const listJobSourcesMcpOutputSchema = z.object({
  checkedAt: z.string(),
  coverage: JobsSnapshotCoverageSchema,
  sources: z.array(
    SourceLedgerRunSchema.pick({
      sourceId: true,
      organization: true,
      status: true,
      attemptedAt: true,
      lastSuccessfulAt: true,
      reason: true,
    }).extend({
      publishedPostingCount: SourceLedgerRunSchema.shape.published,
      quality: SourceQualitySchema.nullable()
        .optional()
        .describe(
          'Completeness of this source\'s published postings and its latest accuracy audit; null when it has none published. Only with `detail: "full"`.',
        ),
    }),
  ),
  pagination: SourcePageSchema.optional(),
});

export const reportJobIssueMcpInputSchema = z
  .object({
    jobId: z
      .string()
      .trim()
      .min(1)
      .max(300)
      .describe("The job's id from search_jobs or get_job."),
    reason: JobReportReasonSchema.describe(
      "closed: gone or its link fails. wrong-*: we show something else than the posting. other: say in note.",
    ),
    note: z
      .string()
      .max(JOB_REPORT_NOTE_MAX)
      .optional()
      .describe(
        "What the posting says. Nothing about the job seeker, no names or contact details.",
      ),
  })
  .strict();

export const reportJobIssueMcpOutputSchema = z.object({
  status: z.literal("received"),
  jobId: z.string().describe("The job page slug the report was filed against."),
  reason: JobReportReasonSchema,
  next: z.string(),
});

function only<T>(values: readonly T[]): T | undefined {
  return values.length === 1 ? values[0] : undefined;
}

function isJobSector(value: string): value is (typeof JOB_SECTORS)[number] {
  return (JOB_SECTORS as readonly string[]).includes(value);
}

function isJobWorkMode(
  value: string,
): value is (typeof JOB_WORK_MODES)[number] {
  return (JOB_WORK_MODES as readonly string[]).includes(value);
}

const TECH_WORDS = new Set(["tech", "technology"]);

/**
 * The job filters an interpreted request maps onto. Only what a filter can
 * express is kept, so `interpreted.filters` is exactly what was applied:
 * one sector or work mode (several stay unfiltered) and words the person
 * actually typed (never the parser's expansions). Entry-level is a
 * preference in search, not a requirement, so it is left to an explicit
 * `seniority`.
 */
export function interpretedJobFilters(
  query: string,
  intent: PublicSearchIntent,
): InterpretedJobFilters {
  const typed = new Set(query.toLocaleLowerCase("en-US").split(/[^a-z0-9+#]+/));
  const schedule = only(intent.employmentTypes);
  const typedRoles = intent.roleTerms.filter((term) => typed.has(term));
  // "tech jobs" asks for tech work, wherever it is; no title says "tech".
  const tech = typedRoles.some((term) => TECH_WORDS.has(term));
  const words = [
    ...typedRoles.filter((term) => !TECH_WORDS.has(term)),
    // No source files its openings under apprenticeship; the title says it.
    ...(schedule === "apprenticeship" ? ["apprentice"] : []),
  ].join(" ");
  // A sector is the employer's. Beside words for the work it only hides jobs:
  // "software" read as the technology sector left 1 of 40 software postings
  // with pay, since most are at a bank (12/22).
  const sector =
    words || tech ? undefined : only(intent.sectors.filter(isJobSector));
  const workMode = only(intent.workModes.filter(isJobWorkMode));
  const filters: InterpretedJobFilters = {};
  if (words) {
    filters.words = words;
  }
  if (intent.locations[0]) {
    filters.location = intent.locations[0];
  }
  if (sector) {
    filters.sector = sector;
  }
  if (tech) {
    filters.techOnly = true;
  }
  if (workMode) {
    filters.workMode = workMode;
  }
  if (schedule === "internship") {
    // The kind of opening says it; the schedule is usually part or full time.
    filters.opportunityKind = schedule;
  } else if (
    schedule === "part_time" ||
    schedule === "full_time" ||
    schedule === "seasonal"
  ) {
    filters.employmentType = schedule;
  }
  if (intent.minimumAnnualPay !== null) {
    filters.minAnnualPay = intent.minimumAnnualPay;
  }
  if (intent.payListed) {
    filters.payDisclosed = true;
  }
  if (intent.noDegree) {
    filters.noDegreeRequired = true;
  }
  return filters;
}

function toSearchQuery(
  input: SearchJobsMcpInput,
  interpreted: InterpretedJobFilters,
): JobSearchQuery {
  const newSince = input.newSince ?? interpreted.newSince;
  return {
    search: interpreted.words ?? null,
    location: input.location?.trim() || interpreted.location || null,
    employer: input.employer?.trim() || null,
    opportunityKind:
      input.opportunityKind ?? interpreted.opportunityKind ?? null,
    sector: input.sector ?? interpreted.sector ?? null,
    workMode: input.workMode ?? interpreted.workMode ?? null,
    employmentType: input.employmentType ?? interpreted.employmentType ?? null,
    sourceTier: input.sourceTier ?? null,
    minPay: input.minPay ?? null,
    compensationPeriod: input.compensationPeriod ?? null,
    minAnnualPay: input.minAnnualPay ?? interpreted.minAnnualPay ?? null,
    payDisclosed: input.payDisclosed ?? interpreted.payDisclosed ?? false,
    noDegreeRequired:
      input.noDegreeRequired ?? interpreted.noDegreeRequired ?? false,
    seniority: input.seniority ?? null,
    skill: input.skill?.trim() || null,
    occupation: input.occupation ?? null,
    techOnly: input.techOnly ?? interpreted.techOnly ?? false,
    license: input.license ?? null,
    shift: input.shift ?? interpreted.shift ?? null,
    withoutShifts: interpreted.withoutShifts ?? [],
    entryLevel: input.entryLevel ?? false,
    newSince: newSince ? new Date(newSince) : null,
    sort: input.sort,
    cursor: input.cursor ?? null,
    limit: input.limit,
  };
}

function toAgentCompensation(
  compensation: PublicJob["compensation"],
): AgentJob["compensation"] {
  const disclosed = compensation.provenance === "disclosed";
  return {
    display: compensation.original,
    currency: disclosed ? compensation.currency : null,
    min: disclosed ? compensation.min : null,
    max: disclosed ? compensation.max : null,
    period: disclosed ? compensation.period : "unknown",
    provenance: compensation.provenance,
  };
}

/** Keep MCP context focused on decision facts rather than web-only imagery. */
export function toAgentJob(job: PublicJob): AgentJob {
  return {
    id: job.id,
    title: job.title,
    employer: job.employer,
    location: job.location,
    opportunityKind: job.opportunityKind,
    sector: job.sector,
    workMode: job.workMode,
    employmentType: job.employmentType,
    compensation: toAgentCompensation(job.compensation),
    facts: job.facts,
    attributes: job.attributes,
    firstSeenAt: job.firstSeenAt,
    postedAt: job.postedAt,
    deadline: job.deadline,
    checkedAt: job.checkedAt,
    freshness: job.freshness,
    applicationUrl: job.applicationUrl,
    url: agentPageUrl(job.pagePath),
    source: {
      organization: job.source.organization,
      sourceUrl: job.source.sourceUrl,
      sourceTier: job.source.sourceTier,
      verifiedAt: job.source.verifiedAt,
    },
  };
}

function jobsGuidance(): z.infer<typeof jobsGuidanceSchema> {
  return {
    applicationAuthority:
      "The job seeker decides whether to apply. This tool never submits applications.",
    sourceAuthority:
      "Open the canonical application URL before acting; the credited source remains authoritative.",
    privacy:
      "Search with non-identifying criteria. Do not send names, contact details, resumes, case notes, disability information, or immigration status.",
  };
}

/** Filters that narrow a search, with the value that turns each off. */
const NARROWING: readonly {
  readonly filter: keyof JobSearchQuery;
  readonly off: null | false;
}[] = [
  { filter: "search", off: null },
  { filter: "location", off: null },
  { filter: "employer", off: null },
  { filter: "opportunityKind", off: null },
  { filter: "sector", off: null },
  { filter: "workMode", off: null },
  { filter: "employmentType", off: null },
  { filter: "minPay", off: null },
  { filter: "minAnnualPay", off: null },
  { filter: "payDisclosed", off: false },
  { filter: "noDegreeRequired", off: false },
  { filter: "seniority", off: null },
  { filter: "skill", off: null },
  { filter: "occupation", off: null },
  { filter: "techOnly", off: false },
  { filter: "license", off: null },
  { filter: "shift", off: null },
  { filter: "entryLevel", off: false },
  { filter: "newSince", off: null },
];

/**
 * Why a search came back empty: each filter that, dropped by itself, leaves
 * postings. A stranger's agent got zero for "entry-level tech jobs with pay"
 * (12/17) and nothing said entryLevel was the filter that emptied it.
 */
function noMatchOf(
  query: JobSearchQuery,
  search: (query: JobSearchQuery) => PublishedJobSearch,
): z.infer<typeof noMatchSchema> {
  const set = NARROWING.filter(({ filter, off }) => query[filter] !== off);
  const counted = set.map(({ filter, off }) => ({
    filter: filter === "search" ? "query words" : filter,
    matching: search({ ...query, [filter]: off, limit: 1 }).coverage
      .matchingPostingCount,
  }));
  const without = counted.filter((row) => row.matching > 0);
  return {
    without,
    note: without.length
      ? `No posting matches every filter. Dropping one leaves: ${without
          .map((row) => `${row.filter} ${row.matching}`)
          .join(", ")}.`
      : "No posting matches every filter, and no single filter explains it. Search again with fewer.",
  };
}

const WORK_FILTERS = [
  "techOnly",
  "sector",
  "occupation",
  "skill",
  "license",
  "opportunityKind",
  "employer",
] as const;

const DAY_MS = 24 * 60 * 60 * 1000;
const HOURS_SAID = {
  day: "day shift",
  evening: "evening shift",
  night: "night shift",
  weekend: "weekends",
} as const;

/** "Posted in the last 7 days", "new this week". */
const LATELY =
  /\b(?:(?:posted|added|listed|new) )?(?:(?:in|within|from|over) )?(?:the )?(?:(?:last|past) (?:(\d+|two|three|four|five|six|ten|few|couple(?: of)?) )?|this )(day|week|month)s?\b/u;
const COUNTED = new Map([
  ["few", 3],
  ["three", 3],
  ["four", 4],
  ["five", 5],
  ["six", 6],
  ["ten", 10],
]);
const DAYS_IN = new Map([
  ["day", 1],
  ["week", 7],
  ["month", 30],
]);

/** The hours and the days said in a query, as filters, and the query without them. */
function timesAsked(query: string, now: Date) {
  const filters: Pick<
    InterpretedJobFilters,
    "shift" | "withoutShifts" | "newSince"
  > = {};
  const says: string[] = [];
  let plain = ` ${query.toLocaleLowerCase("en-US").replaceAll(/['’]/gu, "")} `;
  const lately = LATELY.exec(plain);
  if (lately) {
    const [words, said = "1", unit = "day"] = lately;
    const days =
      (Number(said) || (COUNTED.get(said) ?? 2)) * (DAYS_IN.get(unit) ?? 1);
    filters.newSince = new Date(now.getTime() - days * DAY_MS).toISOString();
    says.push(`new in the last ${days} days`);
    plain = plain.replace(words, " ");
  }
  const { shift, without, rest } = shiftsIn(plain);
  if (shift) {
    filters.shift = shift;
    says.push(HOURS_SAID[shift]);
  }
  if (without.length > 0) {
    filters.withoutShifts = without;
    says.push(...without.map((each) => `no ${HOURS_SAID[each]}`));
  }
  if (says.length === 0) {
    return { rest: query, filters, says };
  }
  // "Second shift jobs" leaves only a word about asking; "shift" is spent.
  const left = rest
    .replaceAll(/\b(?:shifts?|posted)\b/gu, " ")
    .replaceAll(/\s+/gu, " ")
    .trim();
  return { rest: left || "jobs", filters, says };
}

const TOWNS = listWnyMunicipalities().map(({ name }) => name);

/** A town said without "in" ("forklift Tonawanda") is still where. */
function withTown(filters: InterpretedJobFilters): InterpretedJobFilters {
  const town = filters.location
    ? undefined
    : townIn(` ${filters.words ?? ""} `, TOWNS);
  if (!town) {
    return filters;
  }
  const words = ` ${filters.words ?? ""} `
    .replace(` ${town.toLowerCase()} `, " ")
    .trim();
  return {
    ...filters,
    location: town,
    words: words === "" ? undefined : words,
  };
}

/** One search of the openings, as search_jobs answers it everywhere. */
export async function answerJobsSearch(
  input: SearchJobsMcpInput,
  searchOptions: SnapshotOptions & { readonly now?: Date },
  jev: PublicSearchJev = publicSearchJev("jobs-mcp-search"),
) {
  const query = input.query?.trim();
  const asked = timesAsked(query ?? "", searchOptions.now ?? new Date());
  let entryLevelAsked = false;
  const interpreted: z.infer<typeof interpretedQuerySchema> = query
    ? await interpretPublicSearchQuery(asked.rest, [], jev).then(
        ({ intent, mode }) => {
          entryLevelAsked = intent.entryLevel;
          const { filters, says } = asked;
          return {
            mode,
            interpretation: [describeIntent(intent), ...says].join(", "),
            filters: {
              ...withTown(interpretedJobFilters(asked.rest, intent)),
              ...filters,
            },
          };
        },
      )
    : null;
  const searchQuery = toSearchQuery(input, interpreted?.filters ?? {});
  const search = (query: JobSearchQuery) => searchJobs(query, searchOptions);
  let result = firstPage(search, searchQuery);
  // An agent's first query often repeats its filters in words ("tech jobs
  // with pay listed" plus techOnly and payDisclosed), and the leftover words
  // match no title. Rather than an empty list, keep every filter and the
  // words that do match something, drop the rest, and say so.
  if (
    interpreted &&
    result.jobs.length === 0 &&
    searchQuery.search &&
    !searchQuery.cursor
  ) {
    const closest = await closestWords(searchQuery.search, (words) =>
      Promise.resolve(
        search({ ...searchQuery, search: words, limit: 1 }).coverage
          .matchingPostingCount,
      ),
    );
    const relaxed = search({
      ...searchQuery,
      search: closest?.kept ?? null,
    });
    // With no word of theirs left, only a filter that says what the work is can
    // stand in. Otherwise a machinist on second shift is offered a pharmacy.
    const saysTheWork = WORK_FILTERS.some((filter) => searchQuery[filter]);
    if (relaxed.jobs.length > 0 && (closest || saysTheWork)) {
      result = relaxed;
      interpreted.relaxed = closest
        ? {
            droppedWords: closest.dropped,
            keptWords: closest.kept,
            note: `No posting contained all of "${searchQuery.search}", so these match "${closest.kept}" and every other filter, without "${closest.dropped}".`,
          }
        : {
            droppedWords: searchQuery.search,
            note: `No posting contained "${searchQuery.search}", so these results keep every other filter without those words.`,
          };
    }
  }
  // "Entry-level" in words is a preference (see interpretedJobFilters), so
  // the list can hold mid-level roles. Say so, with the filter that narrows
  // it and how many postings that keeps: the interpretation named
  // entry-level while nothing applied it (12/17, a first-time agent's run).
  if (
    interpreted &&
    entryLevelAsked &&
    !searchQuery.seniority &&
    !searchQuery.entryLevel &&
    !searchQuery.cursor &&
    result.jobs.length > 0
  ) {
    const entry = search({
      ...searchQuery,
      seniority: "entry",
      limit: 1,
    });
    interpreted.notApplied = [
      {
        asked: "entry-level",
        filter: 'seniority: "entry"',
        matching: entry.pagination.totalMatching,
        note: `Entry-level was read as a preference, so these results include other levels (each job's attributes.seniority says which). ${entry.pagination.totalMatching} of them are entry-level: search again with seniority: "entry" to keep only those.`,
      },
    ];
  }
  const noMatch =
    result.jobs.length === 0 && !searchQuery.cursor
      ? noMatchOf(searchQuery, search)
      : undefined;
  return {
    interpreted,
    noMatch,
    jobs: result.jobs.map((job) => {
      const agentJob = toAgentJob(job);
      if (input.detail === "full") {
        return agentJob;
      }
      const { facts: _facts, ...summary } = agentJob;
      return summary;
    }),
    pagination: result.pagination,
    employers: result.employers,
    ...(input.coverageDetail === "compact"
      ? compactCoverage(result)
      : { coverage: result.coverage, unreadSources: result.unreadSources }),
    guidance: jobsGuidance(),
  };
}

type PublishedJobSearch = ReturnType<typeof searchJobs>;

/** A cursor that isn't one of ours is the caller's mistake, so say it as one. */
function firstPage(
  search: (query: JobSearchQuery) => PublishedJobSearch,
  query: JobSearchQuery,
): PublishedJobSearch {
  try {
    return search(query);
  } catch (error) {
    throw error instanceof InvalidCursorError
      ? new CannotCall("input", error.message)
      : error;
  }
}

/** One open job by its id, as every answer to an agent shows it. */
export function readAgentJob(
  id: string,
  options: SnapshotOptions & { readonly now?: Date },
): AgentJob | null {
  const job = getPublishedJobById(id, options);
  return job && toAgentJob(job);
}

export function answerJob(
  id: string,
  options: Parameters<typeof readAgentJob>[1],
): z.input<typeof getJobMcpOutputSchema> {
  return { job: readAgentJob(id, options), guidance: jobsGuidance() };
}

export function answerJobSources(
  { detail, limit, cursor }: z.output<typeof listJobSourcesMcpInputSchema>,
  { snapshot }: SnapshotOptions,
): z.input<typeof listJobSourcesMcpOutputSchema> {
  const all = listPublishedJobSources({ snapshot, detail });
  const page = pageSourceRuns(all.sources, { limit, cursor });
  return { ...all, sources: page.items, pagination: page.pagination };
}

/**
 * `coverageDetail: "compact"`: the coverage an agent acts on, without the
 * constant fields or each failed read's reason. On 12/10 the reasons alone
 * were 8.8K characters of a 3-job search, more than the jobs.
 */
/** Unread sources a compact answer names; a stranger's search carried 25 (12/17). */
const COMPACT_UNREAD = 5;

function compactCoverage({ coverage, unreadSources }: PublishedJobSearch) {
  return {
    coverage: {
      checkedAt: coverage.checkedAt,
      evidenceStatus: coverage.evidenceStatus,
      healthySourceCount: coverage.healthySourceCount,
      failedSourceCount: coverage.failedSourceCount,
      staleSourceCount: coverage.staleSourceCount,
      activePostingCount: coverage.activePostingCount,
      matchingPostingCount: coverage.matchingPostingCount,
      returnedPostingCount: coverage.returnedPostingCount,
    },
    // Ones with nothing listed come first: a retained source still shows
    // the openings from its last good read.
    unreadSources: [
      ...unreadSources.filter((source) => source.status === "failed"),
      ...unreadSources.filter((source) => source.status !== "failed"),
    ]
      .slice(0, COMPACT_UNREAD)
      .map(({ organization, status, lastSuccessfulAt }) => ({
        organization,
        status,
        lastSuccessfulAt,
      })),
    unreadSourcesMore:
      unreadSources.length > COMPACT_UNREAD
        ? unreadSources.length - COMPACT_UNREAD
        : undefined,
  };
}

/** What `/mcp`'s instructions say about the Jobs tools. */
export const JOBS_MCP_INSTRUCTIONS = [
  "Jobs: send only non-identifying criteria, never a resume, name, contact details, case notes, disability or immigration status. Give the application link and whether the pay is the employer's own. facts quote the posting; attributes marked classified are a model's reading, so say so when you rely on one. For unreadSources, say those openings could not be read and when they last were, never that there are none. Never imply that Buffalo Projects confirmed eligibility, ranked a candidate or submitted an application. A listing that is closed or wrong: report_job_issue.",
] as const;
