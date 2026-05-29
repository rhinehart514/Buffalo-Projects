import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import {
  createContributionRequest,
  getContributionRequestsForRequester,
} from "@/services/contributionAttributionService";
import { logger } from "@/utils/logger";

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const contributionRequests = await getContributionRequestsForRequester(
      decoded.uid,
    );
    return NextResponse.json({ contributionRequests });
  } catch (err) {
    logger.error("Failed to load contribution requests:", err);
    return NextResponse.json(
      { error: "Could not load contribution requests." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    externalProjectRefId?: string;
    workEntryIds?: string[];
    ownerEmail?: string;
    ownerName?: string;
  } | null;
  const externalProjectRefId = body?.externalProjectRefId?.trim();
  const ownerEmail = body?.ownerEmail?.trim();
  if (!externalProjectRefId || !ownerEmail) {
    return NextResponse.json(
      { error: "externalProjectRefId and ownerEmail are required" },
      { status: 400 },
    );
  }

  try {
    const { request: contributionRequest, token } =
      await createContributionRequest(decoded.uid, {
        externalProjectRefId,
        ownerEmail,
        ownerName: body?.ownerName,
        workEntryIds: (body?.workEntryIds ?? [])
          .filter((id): id is string => typeof id === "string")
          .slice(0, 20),
      });

    return NextResponse.json(
      {
        contributionRequest,
        claimUrl: `/invite/${token}`,
      },
      { status: 201 },
    );
  } catch (err) {
    logger.error("Failed to create contribution request:", err);
    return NextResponse.json(
      { error: "Could not create contribution request." },
      { status: 500 },
    );
  }
}
