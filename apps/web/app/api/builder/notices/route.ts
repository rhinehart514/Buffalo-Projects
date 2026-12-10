import { z } from "zod";

import { recordRequest } from "@/exchanges/http";
import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { readNoticeSetting, setNoticeMuted } from "@/notices/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const bodySchema = z.object({ muted: z.boolean() });

/**
 * GET /api/builder/notices: whether this person has turned notices off, and
 * whether notices are being sent at all (`RECORD_NOTICES`), so Settings never
 * offers a switch for email that doesn't go out.
 */
export function GET(request: Request) {
  return recordRequest(request, async (uid) =>
    buildJson({
      ...(await readNoticeSetting(uid)),
      sending: process.env["RECORD_NOTICES"] === "1",
    }),
  );
}

/** PUT /api/builder/notices: turn notices off, or back on. */
export function PUT(request: Request) {
  return recordRequest(request, async (uid) => {
    const { muted } = await readBuildBody(request, bodySchema);
    await setNoticeMuted(uid, muted);
    return buildJson({ muted });
  });
}
