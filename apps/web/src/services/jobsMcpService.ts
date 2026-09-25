import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import {
  PublicCompensationSchema,
  PublicJobSchema,
  PublicJobSourceSchema,
  type PublicJob,
} from "@/jobs/publicJobSchema";
import { JobsSnapshotCoverageSchema } from "@/jobs/schema";
import { SourceLedgerRunSchema } from "@/publicData/sourceLedger";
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
      .max(120)
      .optional()
      .describe("Words from a title, employer, source, or place."),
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
    newSince: validDate.optional(),
    sort: z
      .enum(JOB_SEARCH_SORTS)
      .default("newest")
      .describe(
        '"newest" lists the most recently posted first. "builder-fit" lists openings most relevant to people building projects, companies, or technology first (a classification, attributes.builderFit from 0 to 1; unknown fit last).',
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

interface JobsMcpServerOptions {
  onSearchCompleted?: (result: {
    matchingCount: number;
    returnedCount: number;
  }) => Promise<void> | void;
}

function toSearchQuery(input: SearchJobsMcpInput): JobSearchQuery {
  return {
    search: input.query?.trim() || null,
    location: input.location?.trim() || null,
    opportunityKind: input.opportunityKind ?? null,
    sector: input.sector ?? null,
    workMode: input.workMode ?? null,
    sourceTier: input.sourceTier ?? null,
    minPay: input.minPay ?? null,
    compensationPeriod: input.compensationPeriod ?? null,
    payDisclosed: input.payDisclosed ?? false,
    noDegreeRequired: input.noDegreeRequired ?? false,
    seniority: input.seniority ?? null,
    skill: input.skill?.trim() || null,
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
function toAgentJob(job: PublicJob): AgentJob {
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

export async function searchJobsForMcp(input: SearchJobsMcpInput) {
  const result = await searchPublishedJobs(toSearchQuery(input));
  return {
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
        "Never imply that Buffalo Projects confirmed eligibility, ranked a candidate, contacted an employer, or submitted an application.",
      ].join("\n"),
    },
  );

  server.registerTool(
    "search_jobs",
    {
      title: "Search Buffalo and Western New York jobs",
      description:
        "Search the free Buffalo Projects index of active Western New York job, internship, apprenticeship, civil-service, training, contract, and temporary openings. Returns source-backed facts and canonical application links. Use non-identifying criteria only.",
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
      const result = await searchJobsForMcp(input);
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

  return server;
}
