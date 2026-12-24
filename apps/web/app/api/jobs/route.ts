import { CACHE_CONTROL as HTTP_CACHE_CONTROL } from "@/lib/http/cache";
import { jsonResponse } from "@/lib/http/response";
import { logFeedRead } from "@/ops/mcpUsage";
import { ensureOrganizationRecord } from "@/organizationRecord/said";
import {
  InvalidJobsQueryError,
  parseJobsQuery,
  searchRestJobs,
} from "@/search/jobs/restSearch";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function errorResponse(message: string, status = 400) {
  return jsonResponse(
    { error: message },
    {
      status,
      headers: { "Cache-Control": HTTP_CACHE_CONTROL.noStore },
    },
  );
}

export async function GET(request: Request) {
  logFeedRead(request, "/api/jobs");
  await ensureOrganizationRecord();
  const now = new Date();
  let query: ReturnType<typeof parseJobsQuery>;
  try {
    query = parseJobsQuery(new URL(request.url).searchParams);
  } catch (error) {
    return errorResponse(
      error instanceof InvalidJobsQueryError
        ? error.message
        : "Invalid query parameters",
    );
  }
  try {
    const response = jsonResponse(searchRestJobs(query, now));
    response.headers.set(
      "Cache-Control",
      "public, max-age=30, s-maxage=60, must-revalidate",
    );
    response.headers.set("Vary", "Accept");
    return response;
  } catch {
    return errorResponse("Jobs are temporarily unavailable", 503);
  }
}
