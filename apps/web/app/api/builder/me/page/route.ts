import { verifyBuilderSubject } from "@/builders/requestAuth";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { jsonResponse } from "@/lib/http/response";
import { readOwnerPage } from "@/profile/public/record/ownerRead";
import type { RecordFacts } from "@/profile/public/record/recordView";
import { logger } from "@/utils/logger";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type OwnerPageBody =
  | { readonly owner: true; readonly facts: RecordFacts }
  | { readonly owner: false }
  | { readonly error: string };

function privateJson(body: OwnerPageBody, status = 200) {
  return jsonResponse(body, {
    status,
    headers: { "Cache-Control": CACHE_CONTROL.privateNoStore },
  });
}

/**
 * GET /api/builder/me/page?handle=x: the signed-in person's own public page
 * with everything they can change on it, or `{ owner: false }` when the page
 * at that handle is not theirs. The server decides; the page never trusts
 * the browser to say who owns it.
 */
export async function GET(request: Request) {
  const subject = await verifyBuilderSubject(request, { requireBuilder: true });
  if (!subject) {
    return privateJson({ owner: false });
  }
  const handle = new URL(request.url).searchParams.get("handle") ?? "";
  try {
    const read = await readOwnerPage(subject, handle);
    if (read.status === "unavailable") {
      return privateJson({ error: "Your page is unavailable right now." }, 503);
    }
    return privateJson(
      read.status === "owner"
        ? { owner: true, facts: read.facts }
        : { owner: false },
    );
  } catch (error) {
    logger.error("[profile] owner page read failed", error);
    return privateJson({ error: "Your page is unavailable right now." }, 500);
  }
}
