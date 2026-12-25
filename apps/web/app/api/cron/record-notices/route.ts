import { sendEventCalls } from "@/adapters/mcp/eventCalls";
import { eventReadsFor } from "@/adapters/mcp/eventReads";
import { cronAuthorized } from "@/lib/http/cronAuth";
import { buildJson } from "@/lib/http/response";
import { getSiteUrl } from "@/lib/siteOrigin";
import { sendNotices } from "@/notices/store";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";
import { configuredMailer } from "@/services/mailer";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 120;

/**
 * GET /api/cron/record-notices: tell people their table needs them.
 *
 * Runs hourly. It first calls the agents whose people asked to hear when
 * something new fits. It emails nobody unless RECORD_NOTICES=1: setting that means
 * Buffalo Projects emails account holders, which is the maintainer's call.
 */
export async function GET(request: Request) {
  if (!cronAuthorized(request)) {
    return buildJson({ error: "Unauthorized" }, 401);
  }
  // Agents asked to be called, so this waits on no email switch.
  const calls = await callAgents();
  if (process.env["RECORD_NOTICES"] !== "1") {
    return buildJson({ calls, sent: 0, skipped: "RECORD_NOTICES is not 1" });
  }
  const mailer = await configuredMailer();
  if (!mailer) {
    return buildJson({ calls, sent: 0, skipped: "no mail provider is set up" });
  }
  const results = await sendNotices({
    mailer,
    tableUrl: `${getSiteUrl()}/app`,
  });
  return buildJson({
    calls,
    sent: results.filter((result) => result.outcome === "sent").length,
    // Counts by outcome only: who was told what stays out of the cron log.
    outcomes: Object.fromEntries(
      [...new Set(results.map((result) => result.outcome))].map((outcome) => [
        outcome,
        results.filter((result) => result.outcome === outcome).length,
      ]),
    ),
  });
}

/** Counts only, and null when it broke: the email goes out either way. */
async function callAgents() {
  try {
    return await sendEventCalls(
      adminDb,
      (grant) => eventReadsFor(adminDb, adminAuth, grant),
      new Date(),
    );
  } catch (error) {
    console.error(
      "[record-notices] event calls failed",
      error instanceof Error ? error.name : "UnknownError",
    );
    return null;
  }
}
