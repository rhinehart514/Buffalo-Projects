import { readJsonBody } from "@/lib/http/body";
import { verifyBuilderSubject } from "@/lib/http/networkAuth";
import { jsonResponse } from "@/lib/http/response";
import {
  BuilderIdentityError,
  changeBuilderHandle,
} from "@/services/builderIdentityService";
import { logger } from "@/utils/logger";

export async function POST(request: Request) {
  const decoded = await verifyBuilderSubject(request, { requireBuilder: true });
  if (!decoded) {
    return jsonResponse({ error: "Unauthorized" }, { status: 401 });
  }

  // SAFETY: only the optional handle is read here, and validateHandle checks its type before use.
  const body = (await readJsonBody(request).catch(() => null)) as {
    handle?: unknown;
  } | null;
  if (!body || !body.handle || typeof body.handle !== "string") {
    return jsonResponse({ error: "handle is required" }, { status: 400 });
  }

  try {
    return jsonResponse(await changeBuilderHandle(decoded.uid, body.handle));
  } catch (err) {
    if (err instanceof BuilderIdentityError) {
      const status =
        err.code === "BUILDER_NOT_FOUND"
          ? 404
          : err.code === "HANDLE_TAKEN"
            ? 409
            : err.code === "HANDLE_RATE_LIMITED"
              ? 429
              : 400;
      return jsonResponse({ error: err.message }, { status });
    }
    logger.error("Handle change transaction failed:", err);
    return jsonResponse({ error: "Failed to change handle" }, { status: 500 });
  }
}
