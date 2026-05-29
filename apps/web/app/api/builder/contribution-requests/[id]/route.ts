import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { updateContributionRequest } from "@/services/contributionAttributionService";
import { logger } from "@/utils/logger";

interface Params {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, { params }: Params) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const body = (await request.json().catch(() => null)) as {
    status?: string;
    declinedReason?: string;
  } | null;
  if (body?.status !== "revoked") {
    return NextResponse.json(
      { error: "Only requester revocation is supported here" },
      { status: 400 },
    );
  }

  try {
    await updateContributionRequest(decoded.uid, id, {
      status: "revoked",
      declinedReason: body.declinedReason,
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    logger.error("Failed to update contribution request:", err);
    return NextResponse.json(
      { error: "Could not update contribution request." },
      { status: 500 },
    );
  }
}
