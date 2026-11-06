import { intelligenceEnabled } from "@/intelligence/policy";
import { runDueWatches } from "@/intelligence/runtime";
import { cronAuthorized } from "@/lib/http/cronAuth";
import { buildJson } from "@/lib/http/response";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function GET(request: Request) {
  if (
    !intelligenceEnabled() ||
    process.env["BUFFALO_INTELLIGENCE_CRON_ENABLED"] !== "1"
  ) {
    return buildJson({ error: "Not available" }, 404);
  }
  if (!cronAuthorized(request)) {
    return buildJson({ error: "Unauthorized" }, 401);
  }
  try {
    return buildJson(await runDueWatches());
  } catch {
    return buildJson(
      { error: "Watch processing unavailable. Private state is retained." },
      503,
    );
  }
}
