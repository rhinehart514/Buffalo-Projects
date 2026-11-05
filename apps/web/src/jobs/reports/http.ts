import { JobReportInputSchema, type JobReportChannel } from "./schema";
import {
  submitJobReport,
  type JobReportOutcome,
  type JobReportSubmitDependencies,
} from "./submit";

import { readTextWithinLimit } from "@/lib/http/body";
import { isTrustedSiteOrigin } from "@/lib/http/origin";
import { jsonResponse } from "@/lib/http/response";

const MAX_BODY_BYTES = 4_000;

export interface JobReportHandlerDependencies extends JobReportSubmitDependencies {
  /** Returns a 429/503 response when the caller is over budget, else null. */
  limit: (identifier: string) => Promise<Response | null>;
  identify: (request: Request) => string;
  /** "web" for the site's own pages, "api" for non-browser clients, null to refuse. */
  channel: (request: Request) => JobReportChannel | null;
}

export const JOB_REPORT_INVALID_MESSAGE =
  "Choose what looks wrong. Notes can be 500 characters.";

type JsonBody = { error: string } | { status: "received" };

function json(body: JsonBody, status: number): Response {
  return jsonResponse(body, {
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
    const raw = await readTextWithinLimit(request, MAX_BODY_BYTES);
    if (raw === null) {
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
  return isTrustedSiteOrigin(request, siteUrl, production) ? "web" : null;
}
