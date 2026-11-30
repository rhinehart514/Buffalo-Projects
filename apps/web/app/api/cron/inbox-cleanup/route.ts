import { createInboxStore } from "@/inbox/store";
import { cronAuthorized } from "@/lib/http/cronAuth";
import { buildJson } from "@/lib/http/response";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Purges Buffalo Inbox email content past its 30-day expiry; drafted events
 * and their quotes stay. Not scheduled: see docs/operations.md#setup-and-switches
 * before adding it to scripts/schedule-crons.sh.
 */
export async function GET(request: Request) {
  if (!cronAuthorized(request)) {
    return buildJson({ error: "Unauthorized" }, 401);
  }
  try {
    const purged = await createInboxStore(adminDb).purgeExpiredContent(
      new Date(),
    );
    return buildJson({ ok: true, purged });
  } catch {
    return buildJson({ error: "Inbox cleanup unavailable" }, 503);
  }
}
