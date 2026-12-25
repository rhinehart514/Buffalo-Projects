import { NextResponse } from "next/server";

import { readEmployerContext } from "@/composition/employerContext";
import { enforce, ipIdentifier } from "@/services/http/rateLimit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/employers/context?employer=&title=: whether we already list this
 * employer and role, and what local postings for the role state they pay.
 */
export async function GET(request: Request): Promise<Response> {
  const limited = await enforce(
    "api.employer-context-public",
    ipIdentifier(request),
  );
  if (limited) {
    return limited;
  }
  const asked = new URL(request.url).searchParams;
  return NextResponse.json(
    await readEmployerContext({
      employer: asked.get("employer")?.slice(0, 240) ?? "",
      title: asked.get("title")?.slice(0, 160) ?? "",
    }),
    { headers: { "Cache-Control": "private, max-age=60" } },
  );
}
