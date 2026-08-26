import { NextResponse } from "next/server";
import { z } from "zod";

import { verifyAuth } from "@/lib/auth";
import { generateShareToken } from "@/lib/privacy";
import { getBuilder, updateBuilder } from "@/services/domainService";
import type { Builder } from "@/types/domain";
import { logger } from "@/utils/logger";

const VALID_PRIVACY = ["private", "link", "public"] as const;
const PrivacyRequest = z
  .object({ privacy: z.enum(VALID_PRIVACY) })
  .strict();
type PrivacySuccess = {
  privacy: (typeof VALID_PRIVACY)[number];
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
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return privateJson({ error: "Unauthorized" }, 401);
  }

  let builder: Awaited<ReturnType<typeof getBuilder>>;
  try {
    builder = await getBuilder(decoded.uid);
  } catch (error) {
    logger.error("Failed to read builder privacy", error);
    return privateJson({ error: "Failed to read privacy" }, 500);
  }
  if (!builder) {
    return privateJson({ error: "Builder profile not found" }, 404);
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

  const updates: Partial<Builder> = {
    privacy: parsed.data.privacy,
  };

  let shareToken: string | undefined;
  if (parsed.data.privacy === "link" && !builder["shareToken"]) {
    shareToken = generateShareToken();
    updates["shareToken"] = shareToken;
  } else if (parsed.data.privacy === "link") {
    shareToken = builder["shareToken"];
  }

  try {
    await updateBuilder(decoded.uid, updates);
  } catch (error) {
    logger.error("Failed to update builder privacy", error);
    return privateJson({ error: "Failed to update privacy" }, 500);
  }

  const response: PrivacySuccess = { privacy: parsed.data.privacy };
  if (shareToken) {
    response.shareToken = shareToken;
  }
  return privateJson(response);
}
