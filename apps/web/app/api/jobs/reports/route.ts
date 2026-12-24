import {
  createJobReportHandler,
  reportRequestChannel,
} from "@/jobs/reports/http";
import { publicJobReporting } from "@/jobs/reports/reporting";
import { getSiteUrl } from "@/lib/siteOrigin";
import { ipIdentifier } from "@/services/http/rateLimit";

export const runtime = "nodejs";

export const POST = createJobReportHandler({
  channel: (request) =>
    reportRequestChannel(
      request,
      getSiteUrl(),
      process.env.NODE_ENV === "production",
    ),
  identify: ipIdentifier,
  ...publicJobReporting(),
});
