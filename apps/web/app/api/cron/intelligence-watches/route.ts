import { timingSafeEqual } from "node:crypto";

import { buildJson } from "@/building/http";
import { intelligenceEnabled, runDueWatches } from "@/intelligence/runtime";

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
    return buildJson(await runDueWatches());
  } catch {
    return buildJson(
      { error: "Watch processing unavailable. Private state is retained." },
      503,
    );
  }
}
