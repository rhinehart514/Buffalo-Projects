import { z } from "zod";

import { siteUrl } from "@/agentDelegation/repositoryTasks";
import { pickQuestions } from "@/exchanges/pool";
import { createEmployerRead, listPooledAsks } from "@/exchanges/poolStore";
import { verifyAdmin } from "@/lib/http/adminAuth";
import { adminRejectionStatus } from "@/lib/http/adminPolicy";
import { parseJsonBody } from "@/lib/http/body";
import { jsonResponse } from "@/lib/http/response";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function refuse(request: Request) {
  return jsonResponse(
    { error: "Unauthorized" },
    { status: adminRejectionStatus(request, "unauthorized") },
  );
}

/** GET /api/admin/employer-asks: per employer, what people are waiting to hear. */
export async function GET(request: Request) {
  if (!(await verifyAdmin(request))) {
    return refuse(request);
  }
  const bySlug = new Map<string, Awaited<ReturnType<typeof listPooledAsks>>>();
  for (const ask of await listPooledAsks()) {
    bySlug.set(ask.organizationSlug, [
      ...(bySlug.get(ask.organizationSlug) ?? []),
      ask,
    ]);
  }
  return jsonResponse({
    employers: [...bySlug]
      .map(([organizationSlug, asks]) => ({
        organizationSlug,
        organizationName: asks[0]?.organizationName ?? organizationSlug,
        waiting: asks.filter((ask) => ask.answer === null).length,
        answered: asks.filter((ask) => ask.answer !== null).length,
        // The operator sees counts, never who asked.
        next: pickQuestions(asks).map((ask) => ({
          subject: ask.subject,
          askers: ask.askers.length,
          firstAskedAt: ask.firstAskedAt,
        })),
      }))
      .sort((a, b) => b.waiting - a.waiting),
  });
}

const bodySchema = z.object({ organizationSlug: z.string().min(1).max(120) });

/** POST /api/admin/employer-asks: issue one link for an employer. Nothing is sent. */
export async function POST(request: Request) {
  if (!(await verifyAdmin(request))) {
    return refuse(request);
  }
  const body = await parseJsonBody(request, bodySchema).catch(() => null);
  if (!body) {
    return jsonResponse({ error: "Invalid request" }, { status: 400 });
  }
  const read = await createEmployerRead(body.organizationSlug);
  if (!read) {
    return jsonResponse(
      { error: "Nothing unanswered for this employer." },
      { status: 409 },
    );
  }
  return jsonResponse(
    { url: `${siteUrl()}/ask/${read.token}`, questions: read.questions },
    { status: 201 },
  );
}
