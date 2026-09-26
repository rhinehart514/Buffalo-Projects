import { NextResponse } from "next/server";
import { z } from "zod";

import {
  builderPrivacySchema,
  type BuilderPrivacy,
} from "@/domain/builderPrivacy";
import { verifyBuilderSubject } from "@/lib/networkAuth";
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
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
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
  const raw = (await request.json().catch(() => null)) as unknown;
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
