import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import {
  PublicCompensationSchema,
  PublicJobSchema,
  PublicJobSourceSchema,
  type PublicJob,
} from "@/jobs/publicJobSchema";
import {
  JobsSnapshotCoverageSchema,
  SECTORS,
  SKILL_REQUIREMENTS,
} from "@/jobs/schema";
import { studentProfileSchema } from "@/jobs/studentMatch";
import { STUDENT_TRACKS } from "@/jobs/studentTracks";
import { STUDY_AREA_SLUGS } from "@/jobs/studyAreas";
import { describeIntent, type PublicSearchIntent } from "@/map/publicSearch";
import {
  interpretPublicSearchQuery,
  publicSearchJev,
  type PublicSearchJev,
} from "@/map/publicSearchJev";
import { PublicSearchModeSchema } from "@/map/searchContract";
import { SourceLedgerRunSchema } from "@/publicData/sourceLedger";
import { matchStudentOpportunities } from "@/services/internshipMatchService";
import {
  JOB_COMPENSATION_PERIODS,
  JOB_OPPORTUNITY_KINDS,
  JOB_SEARCH_DEFAULT_LIMIT,
  JOB_SEARCH_MAX_LIMIT,
  JOB_SEARCH_SORTS,
  JOB_SECTORS,
  JOB_SENIORITY_LEVELS,
  JOB_SOURCE_TIERS,
  JOB_WORK_MODES,
  getPublishedJobById,
  listPublishedJobSources,
  searchPublishedJobs,
  type JobSearchQuery,
} from "@/services/jobSearchService";

const validDate = z
  .string()
  .min(1)
  .max(64)
  .refine((value) => !Number.isNaN(new Date(value).getTime()), {
    message: "newSince must be a valid date",
  });

export const searchJobsMcpInputSchema = z
  .object({
    query: z
      .string()
      .max(240)
      .optional()
      .describe(
        'What the person is looking for, in plain language, such as "entry level remote software jobs" or "nursing jobs near Amherst that pay at least 60k". It is interpreted into the typed filters below, returned as `interpreted`; a filter given explicitly takes precedence.',
      ),
    location: z
      .string()
      .max(100)
      .optional()
      .describe("City, region, or country text, such as Buffalo or Amherst."),
    opportunityKind: z.enum(JOB_OPPORTUNITY_KINDS).optional(),
    sector: z.enum(JOB_SECTORS).optional(),
    workMode: z.enum(JOB_WORK_MODES).optional(),
    sourceTier: z.enum(JOB_SOURCE_TIERS).optional(),
    minPay: z
      .number()
      .min(0)
      .max(1_000_000_000)
      .optional()
      .describe(
        "Minimum disclosed pay (the posting's lower bound) in its stated pay period.",
      ),
    compensationPeriod: z
      .enum(JOB_COMPENSATION_PERIODS)
      .optional()
      .describe("Pair with minPay so hourly and annual amounts are not mixed."),
    minAnnualPay: z
      .number()
      .min(0)
      .max(10_000_000)
      .optional()
      .describe(
        "Minimum disclosed pay converted to a year (hourly pay times 2,080), so hourly and annual postings compare.",
      ),
    payDisclosed: z
      .boolean()
      .optional()
      .describe("Only openings whose posting states its pay."),
    noDegreeRequired: z
      .boolean()
      .optional()
      .describe(
        "Only openings classified with high confidence as saying a degree is not needed, only preferred, or replaceable by experience, or as asking for at most a high school diploma. Postings silent on education are excluded.",
      ),
    seniority: z
      .enum(JOB_SENIORITY_LEVELS)
      .optional()
      .describe(
        "Only openings at this level, as the posting states it or as classified with high confidence (attributes.seniority.basis says which).",
      ),
    skill: z
      .string()
      .min(1)
      .max(40)
      .optional()
      .describe(
        'A skill, tool, or license tag read from the posting, such as "python", "cdl", or "forklift".',
      ),
    occupation: z
      .string()
      .regex(/^\d{2}(?:-\d{1,4}(?:\.\d{2})?)?$/)
      .optional()
      .describe(
        'Only openings classified with high confidence into this O*NET-SOC 2019 occupation, or any occupation under a 2018 SOC prefix: "15-1252" (software developers), "15-12" (computer occupations), "29" (healthcare practitioners). Uncoded openings are excluded.',
      ),
    techOnly: z
      .boolean()
      .optional()
      .describe(
        "Only openings classified with high confidence into a tech occupation: SOC 15-1200 computer occupations, plus computer and information systems managers, data scientists, computer hardware engineers, computer operators, and computer repairers.",
      ),
    newSince: validDate
      .optional()
      .describe(
        "Only openings Buffalo Projects first published after this time (each job's firstSeenAt), whatever their postedAt. To check for new openings, pass coverage.checkedAt from your previous search.",
      ),
    sort: z
      .enum(JOB_SEARCH_SORTS)
      .default("newest")
      .describe(
        '"newest" lists openings most recently added to Buffalo Projects first (firstSeenAt, then postedAt). "builder-fit" lists openings most relevant to people building projects, companies, or technology first (a classification, attributes.builderFit from 0 to 1; unknown fit last).',
      ),
    cursor: z.string().min(1).max(512).optional(),
    limit: z
      .number()
      .int()
      .min(1)
      .max(JOB_SEARCH_MAX_LIMIT)
      .default(JOB_SEARCH_DEFAULT_LIMIT),
  })
  .strict();

export type SearchJobsMcpInput = z.infer<typeof searchJobsMcpInputSchema>;

/** The filters a plain-language query was interpreted into, as input fields. */
export const InterpretedJobFiltersSchema = searchJobsMcpInputSchema
  .pick({
    location: true,
    sector: true,
    workMode: true,
    minAnnualPay: true,
    noDegreeRequired: true,
  })
  .extend({
    words: z
      .string()
      .optional()
      .describe(
        "Words from the query that a title, employer, or place must contain.",
      ),
  });
export type InterpretedJobFilters = z.infer<typeof InterpretedJobFiltersSchema>;

const interpretedQuerySchema = z
  .object({
    mode: PublicSearchModeSchema,
    interpretation: z.string(),
    filters: InterpretedJobFiltersSchema,
  })
  .nullable()
  .describe(
    "How `query` was understood: jev when TypeSafe's Jev interpreted it, local for the deterministic parser alone. Null without a query.",
  );

const getJobMcpInputSchema = z
  .object({ id: z.string().min(1).max(512) })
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

export const searchJobsMcpOutputSchema = z.object({
  interpreted: interpretedQuerySchema,
  jobs: z.array(AgentJobSchema),
  pagination: z.object({
    limit: z.number().int().min(1),
    cursor: z.literal("provided").nullable(),
    nextCursor: z.string().nullable(),
    hasMore: z.boolean(),
    totalMatching: count,
  }),
  coverage: z.object({
    checkedAt: z.string(),
    cacheReadStatus: z.literal("not-applicable"),
    cacheError: z.null(),
    cacheDocumentsRead: count,
    healthySourceCount: count,
    quarantinedSourceCount: count,
    failedSourceCount: count,
    staleSourceCount: count,
    evidenceStatus: z.enum(["current", "partial", "expired", "empty"]),
    expiredPostingCount: count,
    seedPostingCount: count,
    cachedPostingCount: count,
    activePostingCount: count,
    matchingPostingCount: count,
    returnedPostingCount: count,
  }),
  guidance: jobsGuidanceSchema,
});

export const getJobMcpOutputSchema = z.object({
  job: AgentJobSchema.nullable(),
  guidance: jobsGuidanceSchema,
});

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
    }).extend({ publishedPostingCount: SourceLedgerRunSchema.shape.published }),
  ),
});

const skillReasonSchema = z.object({
  skill: z.string(),
  label: z.string(),
  requirement: z.enum(SKILL_REQUIREMENTS),
  postingQuote: z
    .string()
    .describe("The exact posting text that asks for this skill."),
});

export const matchInternshipsMcpOutputSchema = z.object({
  tracks: z.array(z.enum(STUDENT_TRACKS)),
  matches: z.array(
    z.object({
      opportunity: z.object({
        track: z.enum(STUDENT_TRACKS),
        basis: z.enum(["posting", "classified"]),
        evidence: z
          .string()
          .describe(
            "The posting words that make it this track, or the classification it rests on.",
          ),
        area: z
          .enum(STUDY_AREA_SLUGS)
          .nullable()
          .describe(
            "The study area the work falls in, from its occupation or title; null when neither says.",
          ),
      }),
      score: z.number().int().min(0),
      why: z.object({
        skills: z.array(skillReasonSchema),
        field: z.enum(SECTORS).nullable(),
      }),
      missing: z
        .array(skillReasonSchema)
        .describe(
          "Skills the posting requires or prefers that the student did not pick.",
        ),
      job: AgentJobSchema,
    }),
  ),
  coverage: z.object({
    checkedAt: z.string(),
    activePostingCount: count,
    consideredCount: count,
    returnedCount: count,
  }),
  guidance: z.object({
    profileStored: z.literal(false),
    privacy: z.string(),
    applicationAuthority: z.string(),
    sourceAuthority: z.string(),
  }),
});

/** Stateless: the profile is read once to rank openings, then dropped. */
export function matchInternshipsForMcp(
  input: z.infer<typeof studentProfileSchema>,
  options?: Parameters<typeof matchStudentOpportunities>[1],
) {
  const result = matchStudentOpportunities(input, options);
  return {
    ...result,
    matches: result.matches.map((match) => ({
      ...match,
      job: toAgentJob(match.job),
    })),
  };
}

interface JobsMcpServerOptions {
  /** Jev access for interpreting plain-language queries. */
  jev?: PublicSearchJev;
  onSearchCompleted?: (result: {
    matchingCount: number;
    returnedCount: number;
  }) => Promise<void> | void;
}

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
  const words = intent.roleTerms.filter((term) => typed.has(term)).join(" ");
  const sector = only(intent.sectors.filter(isJobSector));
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
  if (workMode) {
    filters.workMode = workMode;
  }
  if (intent.minimumAnnualPay !== null) {
    filters.minAnnualPay = intent.minimumAnnualPay;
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
  return {
    search: interpreted.words ?? null,
    location: input.location?.trim() || interpreted.location || null,
    opportunityKind: input.opportunityKind ?? null,
    sector: input.sector ?? interpreted.sector ?? null,
    workMode: input.workMode ?? interpreted.workMode ?? null,
    sourceTier: input.sourceTier ?? null,
    minPay: input.minPay ?? null,
    compensationPeriod: input.compensationPeriod ?? null,
    minAnnualPay: input.minAnnualPay ?? interpreted.minAnnualPay ?? null,
    payDisclosed: input.payDisclosed ?? false,
    noDegreeRequired:
      input.noDegreeRequired ?? interpreted.noDegreeRequired ?? false,
    seniority: input.seniority ?? null,
    skill: input.skill?.trim() || null,
    occupation: input.occupation ?? null,
    techOnly: input.techOnly ?? false,
    newSince: input.newSince ? new Date(input.newSince) : null,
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

export async function searchJobsForMcp(
  input: SearchJobsMcpInput,
  jev: PublicSearchJev = publicSearchJev("jobs-mcp-search"),
  searchOptions?: Parameters<typeof searchPublishedJobs>[1],
) {
  const query = input.query?.trim();
  const interpreted = query
    ? await interpretPublicSearchQuery(query, [], jev).then(
        ({ intent, mode }) => ({
          mode,
          interpretation: describeIntent(intent),
          filters: interpretedJobFilters(query, intent),
        }),
      )
    : null;
  const searchQuery = toSearchQuery(input, interpreted?.filters ?? {});
  const result = searchOptions
    ? await searchPublishedJobs(searchQuery, searchOptions)
    : await searchPublishedJobs(searchQuery);
  return {
    interpreted,
    jobs: result.jobs.map(toAgentJob),
    pagination: result.pagination,
    coverage: result.coverage,
    guidance: jobsGuidance(),
  };
}

export function createJobsMcpServer(
  options: JobsMcpServerOptions = {},
): McpServer {
  const server = new McpServer(
    { name: "buffalo-jobs", version: "0.1.0" },
    {
      instructions: [
        "Use Buffalo Jobs to find current Western New York openings from public sources.",
        "Send only non-identifying search criteria. Never send a resume, candidate identity, contact information, case notes, disability information, or immigration status.",
        "Present checkedAt, source attribution, disclosed compensation provenance, and the canonical application URL with every recommendation.",
        "facts (pay, experience, workMode, deadline, skills) are read from the posting; each carries the exact posting text it was read from. Each skill says whether the posting requires it, prefers it, or only mentions it. A null fact means the posting does not say, not no.",
        "Every job field has the type given by the JSON Schema at https://buffaloprojects.com/schemas/job.json; tools return the decision facts from it, without imagery.",
        'attributes (workMode, degree, seniority) give the value filters use, with basis "posting" (stated in the posting or its hiring system) or "classified" (a model classification with its confidence, not a quote). Say "classified" when you rely on one. attributes.builderFit (0-1) is a classification of relevance to builders.',
        "For a student, use match_internships with only its fixed options (school year, skill tags, fields, work modes). It ranks openings for the student and stores nothing.",
        "Never imply that Buffalo Projects confirmed eligibility, ranked a candidate, contacted an employer, or submitted an application.",
      ].join("\n"),
    },
  );

  registerJobsMcpTools(server, options);
  return server;
}

/** Internship matching for a student, on both the Jobs and public servers. */
function registerStudentMatchTool(server: McpServer): void {
  server.registerTool(
    "match_internships",
    {
      title: "Match a student to Buffalo internships",
      description:
        "Rank current Western New York internships and early-career openings for one student. Describe the student only with the fixed options: school year, skill tags, fields, and work modes. No name, school, contact detail, resume, or free text is accepted, and nothing is stored. Each match says why, with the posting's own words, and lists required skills the student did not pick.",
      inputSchema: studentProfileSchema,
      outputSchema: matchInternshipsMcpOutputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    (input) => {
      const result = matchInternshipsForMcp(input);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        structuredContent: result,
      };
    },
  );
}

/** Register the same read tools on either the public or Jobs-only server. */
export function registerJobsMcpTools(
  server: McpServer,
  options: JobsMcpServerOptions = {},
): void {
  server.registerTool(
    "search_jobs",
    {
      title: "Search Buffalo and Western New York jobs",
      description:
        "Search the free Buffalo Projects index of active Western New York job, internship, apprenticeship, civil-service, training, contract, and temporary openings. Describe what the person wants in `query`, in plain language; the result's `interpreted` shows the filters it was understood as, so you can correct them with explicit filters. Returns source-backed facts and canonical application links. Use non-identifying criteria only.",
      inputSchema: searchJobsMcpInputSchema,
      outputSchema: searchJobsMcpOutputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (input) => {
      const result = await searchJobsForMcp(input, options.jev);
      await options.onSearchCompleted?.({
        matchingCount: result.pagination.totalMatching,
        returnedCount: result.jobs.length,
      });
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(result, null, 2),
          },
        ],
        structuredContent: result,
      };
    },
  );

  server.registerTool(
    "get_job",
    {
      title: "Get a Buffalo job",
      description:
        "Load one active, source-backed opening by an ID returned from search_jobs.",
      inputSchema: getJobMcpInputSchema,
      outputSchema: getJobMcpOutputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    ({ id }) => {
      const job = getPublishedJobById(id);
      if (!job) {
        return {
          content: [{ type: "text", text: "No active job matched that ID." }],
          structuredContent: { job: null, guidance: jobsGuidance() },
        };
      }
      const result = { job: toAgentJob(job), guidance: jobsGuidance() };
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        structuredContent: result,
      };
    },
  );

  server.registerTool(
    "list_job_sources",
    {
      title: "List Buffalo Jobs sources",
      description:
        "List source health, check times, and published posting counts for the current Jobs snapshot.",
      inputSchema: z.object({}).strict(),
      outputSchema: listJobSourcesMcpOutputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    () => {
      const result = listPublishedJobSources();
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        structuredContent: result,
      };
    },
  );
  registerStudentMatchTool(server);
}
