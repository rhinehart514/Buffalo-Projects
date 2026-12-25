import { z } from "zod";

import { readTextWithinLimit } from "@/lib/http/body";
import { privateNoStoreJson as json } from "@/lib/http/noStoreJson";
import { isTrustedSiteOrigin } from "@/lib/http/origin";
import { getSiteUrl } from "@/lib/siteOrigin";
import { readPasted } from "@/organizations/pastedPosting";
import { enforce, ipIdentifier } from "@/services/http/rateLimit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const pastedSchema = z.object({
  pasted: z.string().trim().min(3).max(20_000),
});

/**
 * POST /api/employers/read { pasted }: a job as a link or its own words, read
 * into the fields of a posting. No account, and nothing is stored.
 */
export async function POST(request: Request): Promise<Response> {
  if (
    !isTrustedSiteOrigin(
      request,
      getSiteUrl(),
      process.env.NODE_ENV === "production",
    )
  ) {
    return json({ error: "Forbidden" }, 403);
  }
  const limited = await enforce(
    "api.employer-read-public",
    ipIdentifier(request),
  );
  if (limited) {
    return limited;
  }
  const raw = await readTextWithinLimit(request, 60_000);
  if (raw === null) {
    return json({ error: "That’s longer than one job. Paste one." }, 413);
  }
  try {
    const { pasted } = pastedSchema.parse(JSON.parse(raw));
    return json(await readPasted(pasted));
  } catch {
    return json({ error: "Paste a link or the job’s words." }, 400);
  }
}
