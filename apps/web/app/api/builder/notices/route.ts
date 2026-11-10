import { z } from "zod";

import { recordRequest } from "@/exchanges/http";
import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { readNoticeSetting, setNoticeMuted } from "@/profile/noticeStore";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const bodySchema = z.object({ muted: z.boolean() });

/** GET /api/builder/notices: whether this person has turned notices off. */
export function GET(request: Request) {
  return recordRequest(request, async (uid) =>
    buildJson(await readNoticeSetting(uid)),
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
