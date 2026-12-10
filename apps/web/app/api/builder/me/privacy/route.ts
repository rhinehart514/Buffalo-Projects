import { z } from "zod";

import {
  BuilderIdentityError,
  clearBuilderPublication,
  getBuilderPrivacyState,
} from "@/builders/identity";
import { verifyBuilderSubject } from "@/builders/requestAuth";
import type { BuilderPrivacy } from "@/domain/builderPrivacy";
import { readJsonBody } from "@/lib/http/body";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { jsonResponse } from "@/lib/http/response";
import { logger } from "@/utils/logger";

/**
 * Nothing about a builder is public (12/8). This route reads the stored page
 * choice and clears an older "link" or "public" one back to private. It no
 * longer publishes, shares or mints a share token.
 */
const PrivacyRequest = z.object({ privacy: z.literal("private") }).strict();
type PrivacyResponseBody = { error: string } | { privacy: BuilderPrivacy };

function privateJson(body: PrivacyResponseBody, status = 200) {
  return jsonResponse(body, {
    status,
    headers: { "Cache-Control": CACHE_CONTROL.privateNoStore },
  });
}

function identityErrorResponse(error: BuilderIdentityError) {
  if (error.code === "BUILDER_NOT_FOUND") {
    return privateJson({ error: error.message }, 404);
  }
  return privateJson({ error: "Your page choice can't change right now" }, 400);
}

export async function GET(request: Request) {
  const decoded = await verifyBuilderSubject(request, { requireBuilder: true });
  if (!decoded) {
    return privateJson({ error: "Unauthorized" }, 401);
  }
  try {
    return privateJson(await getBuilderPrivacyState(decoded.uid));
  } catch (error) {
    if (error instanceof BuilderIdentityError) {
      return identityErrorResponse(error);
    }
    logger.error("Failed to read builder privacy", error);
    return privateJson({ error: "Failed to read privacy" }, 500);
  }
}

export async function POST(request: Request) {
  const decoded = await verifyBuilderSubject(request, { requireBuilder: true });
  if (!decoded) {
    return privateJson({ error: "Unauthorized" }, 401);
  }

  // SAFETY: request JSON is immediately validated by PrivacyRequest.safeParse below.
  const raw = await readJsonBody(request).catch(() => null);
  const parsed = PrivacyRequest.safeParse(raw);
  if (!parsed.success) {
    return privateJson(
      {
        error:
          "Builder pages are private. The only accepted value is privacy: private.",
      },
      400,
    );
  }

  try {
    return privateJson(await clearBuilderPublication(decoded.uid));
  } catch (error) {
    if (error instanceof BuilderIdentityError) {
      return identityErrorResponse(error);
    }
    logger.error("Failed to update builder privacy", error);
    return privateJson({ error: "Failed to update privacy" }, 500);
  }
}
