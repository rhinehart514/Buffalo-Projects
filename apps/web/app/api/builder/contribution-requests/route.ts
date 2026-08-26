import { NextResponse } from "next/server";
import { z } from "zod";

import { verifyAuth } from "@/lib/auth";
import {
  createContributionRequest,
  getContributionRequestsForRequester,
} from "@/services/contributionAttributionService";
import { logger } from "@/utils/logger";

const createContributionRequestSchema = z.object({
  externalProjectRefId: z.string(),
  workEntryIds: z.array(z.string()).optional(),
  ownerEmail: z.string(),
  ownerName: z.string().optional(),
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

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return noStoreJson({ error: "Unauthorized" }, 401);
  }

  try {
    const contributionRequests = await getContributionRequestsForRequester(
      decoded.uid,
    );
    return noStoreJson({ contributionRequests });
  } catch (err) {
    logger.error("Failed to load contribution requests:", err);
    return noStoreJson({ error: "Could not load contribution requests." }, 500);
  }
}

export async function POST(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return noStoreJson({ error: "Unauthorized" }, 401);
  }

  let parsedBody: unknown;
  try {
    parsedBody = await request.json();
  } catch {
    return noStoreJson({ error: "Invalid body" }, 400);
  }
  const bodyResult = createContributionRequestSchema.safeParse(parsedBody);
  if (!bodyResult.success) {
    return noStoreJson({ error: "Invalid body" }, 400);
  }
  const body = bodyResult.data;
  const externalProjectRefId = body.externalProjectRefId.trim();
  const ownerEmail = body.ownerEmail.trim();
  if (!externalProjectRefId || !ownerEmail) {
    return noStoreJson(
      { error: "externalProjectRefId and ownerEmail are required" },
      400,
    );
  }

  try {
    const { request: contributionRequest, token } =
      await createContributionRequest(decoded.uid, {
        externalProjectRefId,
        ownerEmail,
        ownerName: body?.ownerName,
        workEntryIds: (body.workEntryIds ?? []).slice(0, 20),
      });

    return noStoreJson(
      {
        contributionRequest,
        claimUrl: `/invite/${token}`,
      },
      201,
    );
  } catch (err) {
    logger.error("Failed to create contribution request:", err);
    return noStoreJson({ error: "Could not create contribution request." }, 500);
  }
}
