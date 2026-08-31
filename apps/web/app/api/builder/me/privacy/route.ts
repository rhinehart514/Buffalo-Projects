import { NextResponse } from "next/server";
import { z } from "zod";

import {
  builderPrivacySchema,
  type BuilderPrivacy,
} from "@/domain/builderPrivacy";
import { verifyAuth } from "@/lib/auth";
import {
  BuilderIdentityError,
  changeBuilderPrivacy,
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

export async function POST(request: Request) {
  const decoded = await verifyAuth(request, { requireBuilder: true });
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
    if (
      error instanceof BuilderIdentityError &&
      error.code === "BUILDER_NOT_FOUND"
    ) {
      return privateJson({ error: error.message }, 404);
    }
    logger.error("Failed to update builder privacy", error);
    return privateJson({ error: "Failed to update privacy" }, 500);
  }
}
