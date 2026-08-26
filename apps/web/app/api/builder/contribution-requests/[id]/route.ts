import { NextResponse } from "next/server";
import { z } from "zod";

import { verifyAuth } from "@/lib/auth";
import { updateContributionRequest } from "@/services/contributionAttributionService";
import { logger } from "@/utils/logger";

interface Params {
  params: Promise<{ id: string }>;
}

const revokeContributionRequestSchema = z.object({
  status: z.literal("revoked"),
  declinedReason: z.string().optional(),
});

function noStoreJson<T>(body: T, status?: number) {
  const init: ResponseInit = {
    headers: { "Cache-Control": "private, no-store" },
  };
  if (status !== undefined) {
    init.status = status;
  }
  return NextResponse.json(body, init);
}

export async function PATCH(request: Request, { params }: Params) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return noStoreJson({ error: "Unauthorized" }, 401);
  }

  const { id } = await params;
  let parsedBody: unknown;
  try {
    parsedBody = await request.json();
  } catch {
    return noStoreJson({ error: "Invalid body" }, 400);
  }
  const bodyResult = revokeContributionRequestSchema.safeParse(parsedBody);
  if (!bodyResult.success) {
    return noStoreJson(
      { error: "Only requester revocation is supported here" },
      400,
    );
  }
  const body = bodyResult.data;

  try {
    await updateContributionRequest(decoded.uid, id, {
      status: "revoked",
      declinedReason: body.declinedReason,
    });
    return noStoreJson({ ok: true });
  } catch (err) {
    logger.error("Failed to update contribution request:", err);
    return noStoreJson({ error: "Could not update contribution request." }, 500);
  }
}
