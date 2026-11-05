import { z } from "zod";

import {
  builderPrivacySchema,
  type BuilderPrivacy,
} from "@/domain/builderPrivacy";
import { readJsonBody } from "@/lib/http/body";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { verifyBuilderSubject } from "@/lib/http/networkAuth";
import { jsonResponse } from "@/lib/http/response";
import {
  BuilderIdentityError,
  changeBuilderPrivacy,
  getBuilderPrivacyState,
  rotateBuilderShareToken,
} from "@/services/builderIdentityService";
import { logger } from "@/utils/logger";

const PrivacyRequest = z.object({ privacy: builderPrivacySchema }).strict();
type PrivacySuccess = {
  privacy: BuilderPrivacy;
  shareToken?: string;
};
type PrivacyResponseBody = { error: string } | PrivacySuccess;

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
  if (error.code === "PROFILE_NOT_LINK_SHARED") {
    return privateJson({ error: error.message }, 409);
  }
  return privateJson({ error: "Profile publication is unavailable" }, 400);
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
      { error: "privacy must be one of: private, link, public" },
      400,
    );
  }

  try {
    return privateJson(
      await changeBuilderPrivacy(decoded.uid, parsed.data.privacy),
    );
  } catch (error) {
    if (error instanceof BuilderIdentityError) {
      return identityErrorResponse(error);
    }
    logger.error("Failed to update builder privacy", error);
    return privateJson({ error: "Failed to update privacy" }, 500);
  }
}

export async function PATCH(request: Request) {
  const decoded = await verifyBuilderSubject(request, { requireBuilder: true });
  if (!decoded) {
    return privateJson({ error: "Unauthorized" }, 401);
  }
  try {
    return privateJson(await rotateBuilderShareToken(decoded.uid));
  } catch (error) {
    if (error instanceof BuilderIdentityError) {
      return identityErrorResponse(error);
    }
    logger.error("Failed to rotate builder share token", error);
    return privateJson({ error: "Failed to replace share link" }, 500);
  }
}
