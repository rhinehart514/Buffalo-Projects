import {
  resolveOwnerBuilderPreviewRecord,
  type PublicBuilderRecordProjection,
} from "@/composition/publicBuilderReads";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { verifyBuilderSubject } from "@/lib/http/networkAuth";
import { jsonResponse } from "@/lib/http/response";
import { getBuilder } from "@/services/domainService";
import { getSiteUrl } from "@/utils/env";
import { logger } from "@/utils/logger";

type OwnerPreviewResponse =
  | { error: string }
  | { profile: PublicBuilderRecordProjection };

function privateJson(body: OwnerPreviewResponse, status = 200) {
  return jsonResponse(body, {
    status,
    headers: { "Cache-Control": CACHE_CONTROL.privateNoStore },
  });
}

export async function GET(request: Request) {
  const decoded = await verifyBuilderSubject(request, { requireBuilder: true });
  if (!decoded) {
    return privateJson({ error: "Unauthorized" }, 401);
  }
  try {
    const builder = await getBuilder(decoded.uid);
    if (!builder) {
      return privateJson({ error: "Builder profile not found" }, 404);
    }
    const result = await resolveOwnerBuilderPreviewRecord({
      uid: decoded.uid,
      handle: builder.handle,
      siteUrl: getSiteUrl(),
    });
    if (result.status === "not-found") {
      return privateJson({ error: "Builder profile not found" }, 404);
    }
    if (result.status === "unavailable") {
      return privateJson({ error: "Profile preview is unavailable" }, 503);
    }
    return privateJson({ profile: result.value });
  } catch (error) {
    logger.error("Failed to build owner Profile preview", error);
    return privateJson({ error: "Profile preview is unavailable" }, 500);
  }
}
