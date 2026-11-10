import { siteUrl } from "@/agentDelegation/repositoryTasks";
import { cronAuthorized } from "@/lib/http/cronAuth";
import { buildJson } from "@/lib/http/response";
import { sendNotices } from "@/profile/noticeStore";
import { configuredMailer } from "@/services/mailer";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 120;

/**
 * GET /api/cron/record-notices: tell people their table needs them.
 *
 * Off unless RECORD_NOTICES=1, and not on any schedule: turning this on means
 * Buffalo Projects emails account holders, which is the maintainer's call.
 */
export async function GET(request: Request) {
  if (!cronAuthorized(request)) {
    return buildJson({ error: "Unauthorized" }, 401);
  }
  if (process.env["RECORD_NOTICES"] !== "1") {
    return buildJson({ sent: 0, skipped: "RECORD_NOTICES is not 1" });
  }
  const mailer = await configuredMailer();
  if (!mailer) {
    return buildJson({ sent: 0, skipped: "no mail provider is set up" });
  }
  const results = await sendNotices({ mailer, tableUrl: `${siteUrl()}/app` });
  return buildJson({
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
