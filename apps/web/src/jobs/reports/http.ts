import { JobReportInputSchema, type JobReportRecord } from "./schema";
import { hashReporter } from "./store";

const MAX_BODY_BYTES = 4_000;

/** The published job a report points at, as the server resolves it. */
export interface ReportedJob {
  recordId: string | null;
  employer: string;
  sourceId: string;
  sourceOrganization: string | null;
}

export interface JobReportHandlerDependencies {
  /** Returns a 429/503 response when the caller is over budget, else null. */
  limit: (identifier: string) => Promise<Response | null>;
  identify: (request: Request) => string;
  isTrustedOrigin: (request: Request) => boolean;
  findJob: (jobId: string) => ReportedJob | null;
  save: (record: JobReportRecord) => Promise<void>;
  salt: () => string;
  now: () => Date;
}

type JsonBody = { error: string } | { status: "received" };

function json(body: JsonBody, status: number): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

/**
 * POST /api/jobs/reports. One tap, no account, no cookie: a viewer says a
 * listing looks wrong. Bots that fill the hidden field get the same answer as
 * people, and nothing is stored.
 */
export function createJobReportHandler(deps: JobReportHandlerDependencies) {
  return async function POST(request: Request): Promise<Response> {
    if (!deps.isTrustedOrigin(request)) {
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
      return json({ error: "Choose what looks wrong." }, 400);
    }
    const parsed = JobReportInputSchema.safeParse(body);
    if (!parsed.success) {
      return json(
        { error: "Choose what looks wrong. Notes can be 500 characters." },
        400,
      );
    }
    if (parsed.data.website) {
      return json({ status: "received" }, 201);
    }
    const job = deps.findJob(parsed.data.jobId);
    if (!job) {
      return json({ error: "We could not find that listing." }, 404);
    }
    try {
      await deps.save({
        jobId: parsed.data.jobId,
        jobRecordId: job.recordId,
        employer: job.employer,
        sourceId: job.sourceId,
        sourceOrganization: job.sourceOrganization,
        reason: parsed.data.reason,
        note: parsed.data.note,
        createdAt: deps.now().toISOString(),
        ipHash: hashReporter(identifier, deps.salt()),
      });
    } catch {
      return json({ error: "Your report could not be saved." }, 503);
    }
    return json({ status: "received" }, 201);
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
 * outside production so local and preview testing work.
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
