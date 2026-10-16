import { timingSafeEqual } from "node:crypto";

import { buildJson } from "@/building/http";
import { createInboxStore } from "@/inbox/store";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Purges Buffalo Inbox email content past its 30-day expiry; drafted events
 * and their quotes stay. Not scheduled: see docs/operations/buffalo-inbox.md
 * before adding it to the Vercel cron config.
 */
export async function GET(request: Request) {
  const secret = process.env["CRON_SECRET"];
  const expected = Buffer.from(`Bearer ${secret ?? ""}`);
  const supplied = Buffer.from(request.headers.get("Authorization") ?? "");
  if (
    !secret ||
    expected.length !== supplied.length ||
    !timingSafeEqual(expected, supplied)
  ) {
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
