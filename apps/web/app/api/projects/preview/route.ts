import { NextResponse } from "next/server";

import { previewRepo } from "@/projectRecord/read/preview";
import { enforce, ipIdentifier } from "@/services/http/rateLimit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/projects/preview?repo=owner/name: one public repository's twelve
 * weeks, measured as a kept project is, with no account and nothing stored.
 * What the reading an agent's link opens draws, one row at a time.
 */
export async function GET(request: Request) {
  const limited = await enforce(
    "api.project-check-public",
    ipIdentifier(request),
  );
  if (limited) {
    return limited;
  }
  const repo = new URL(request.url).searchParams.get("repo")?.slice(0, 300);
  const result = await previewRepo(repo ?? "");
  if (result.status === "read") {
    return NextResponse.json(result, {
      headers: { "Cache-Control": "private, max-age=600" },
    });
  }
  const status =
    result.status === "limited" ? 503 : result.status === "invalid" ? 400 : 404;
  const error =
    result.status === "limited"
      ? "GitHub is limiting reads right now. Try again in a few minutes."
      : result.status === "invalid"
        ? "Name a repository as owner/name."
        : "GitHub shows no public repository by that name.";
  return NextResponse.json({ status: result.status, error }, { status });
}
