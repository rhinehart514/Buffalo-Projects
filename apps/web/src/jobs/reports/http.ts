import {
  JobReportInputSchema,
  type JobReportChannel,
  type JobReportInput,
  type JobReportRecord,
} from "./schema";
import { hashReporter } from "./store";

const MAX_BODY_BYTES = 4_000;

/** The published job a report points at, as the server resolves it. */
export interface ReportedJob {
  /** The job page slug; stored as the report's `jobId` whatever the caller sent. */
  slug: string;
  recordId: string | null;
  employer: string;
  sourceId: string;
  sourceOrganization: string | null;
}

/** What storing a report needs, shared by the HTTP endpoint and the MCP tool. */
export interface JobReportSubmitDependencies {
  findJob: (jobId: string) => ReportedJob | null;
  save: (record: JobReportRecord) => Promise<void>;
  salt: () => string;
  now: () => Date;
}

export interface JobReportHandlerDependencies extends JobReportSubmitDependencies {
  /** Returns a 429/503 response when the caller is over budget, else null. */
  limit: (identifier: string) => Promise<Response | null>;
  identify: (request: Request) => string;
  /** "web" for the site's own pages, "api" for non-browser clients, null to refuse. */
  channel: (request: Request) => JobReportChannel | null;
}

export type JobReportOutcome =
  | { kind: "received"; jobId: string }
  | { kind: "not-found"; error: string }
  | { kind: "unavailable"; error: string };

export const JOB_REPORT_INVALID_MESSAGE =
  "Choose what looks wrong. Notes can be 500 characters.";

/**
 * Stores one report parsed by `JobReportInputSchema`. The caller has already
 * spent the reporter's rate-limit budget. Employer and source come from the
 * published snapshot, never from the caller; a filled honeypot is answered
 * like a person and stores nothing.
 */
export async function submitJobReport(
  input: JobReportInput,
  reporter: { identifier: string; channel: JobReportChannel },
  deps: JobReportSubmitDependencies,
): Promise<JobReportOutcome> {
  if (input.website) {
    return { kind: "received", jobId: input.jobId };
  }
  const job = deps.findJob(input.jobId);
  if (!job) {
    return { kind: "not-found", error: "We could not find that listing." };
  }
  try {
    await deps.save({
      jobId: job.slug,
      jobRecordId: job.recordId,
      employer: job.employer,
      sourceId: job.sourceId,
      sourceOrganization: job.sourceOrganization,
      reason: input.reason,
      note: input.note,
      createdAt: deps.now().toISOString(),
      ipHash: hashReporter(reporter.identifier, deps.salt()),
      channel: reporter.channel,
    });
  } catch {
    return { kind: "unavailable", error: "Your report could not be saved." };
  }
  return { kind: "received", jobId: job.slug };
}

type JsonBody = { error: string } | { status: "received" };

function json(body: JsonBody, status: number): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

const OUTCOME_STATUS: Record<JobReportOutcome["kind"], number> = {
  received: 201,
  "not-found": 404,
  unavailable: 503,
};

/**
 * POST /api/jobs/reports. One tap, no account, no cookie: a viewer says a
 * listing looks wrong. Scripts may call it too: a request without an Origin
 * header (browsers always send one on POST) is an API client, and a foreign
 * Origin is refused. Both share the per-IP budget.
 */
export function createJobReportHandler(deps: JobReportHandlerDependencies) {
  return async function POST(request: Request): Promise<Response> {
    const channel = deps.channel(request);
    if (!channel) {
      return json({ error: "Forbidden" }, 403);
    }
    const identifier = deps.identify(request);
    const limited = await deps.limit(identifier);
    if (limited) {
      return limited;
    }
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) {
      return json({ error: "Report is too long." }, 413);
    }
    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      return json({ error: JOB_REPORT_INVALID_MESSAGE }, 400);
    }
    const parsed = JobReportInputSchema.safeParse(body);
    if (!parsed.success) {
      return json({ error: JOB_REPORT_INVALID_MESSAGE }, 400);
    }
    const outcome = await submitJobReport(
      parsed.data,
      { identifier, channel },
      deps,
    );
    return outcome.kind === "received"
      ? json({ status: "received" }, OUTCOME_STATUS.received)
      : json({ error: outcome.error }, OUTCOME_STATUS[outcome.kind]);
  };
}

function originOf(value: string): string | null {
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

/**
 * Same-origin check: the configured site origin, plus the request's own origin
 * outside production so local and preview testing work. A missing Origin
 * fails, so browser-only endpoints such as email sign-up can use it as is.
 */
export function isTrustedReportOrigin(
  request: Request,
  siteUrl: string,
  production: boolean,
): boolean {
  const origin = request.headers.get("origin");
  if (!origin) {
    return false;
  }
  const allowed = new Set<string>();
  const site = originOf(siteUrl);
  if (site) {
    allowed.add(site);
  }
  if (!production) {
    const own = originOf(request.url);
    if (own) {
      allowed.add(own);
    }
  }
  return allowed.has(origin);
}

/**
 * Reports accept non-browser clients. The site's own pages are "web". No
 * Origin header means a script or server (browsers always send one on POST):
 * "api". Any other Origin is a browser on someone else's site, refused so
 * pages elsewhere cannot spend a visitor's report budget.
 */
export function reportRequestChannel(
  request: Request,
  siteUrl: string,
  production: boolean,
): JobReportChannel | null {
  if (!request.headers.has("origin")) {
    return "api";
  }
  return isTrustedReportOrigin(request, siteUrl, production) ? "web" : null;
}
