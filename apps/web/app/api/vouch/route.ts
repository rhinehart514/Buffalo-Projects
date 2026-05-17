import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { createVouch, getBuilder } from "@/services/acceleratorService";
import { logger } from "@/utils/logger";

export async function POST(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as { builderId?: string };
    const builderId = body.builderId?.trim();

    if (!builderId) {
      return NextResponse.json(
        { error: "builderId is required" },
        { status: 400 },
      );
    }

    // Can't vouch for yourself
    if (builderId === decoded.uid) {
      return NextResponse.json(
        { error: "You can't create a vouch for yourself" },
        { status: 400 },
      );
    }

    // Verify the target builder exists
    const builder = await getBuilder(builderId);
    if (!builder) {
      return NextResponse.json({ error: "Builder not found" }, { status: 404 });
    }

    const vouch = await createVouch(builderId);
    return NextResponse.json({ token: vouch.token }, { status: 201 });
  } catch (err) {
    logger.error("Error creating vouch:", err);
    return NextResponse.json(
      { error: "Failed to create vouch" },
      { status: 500 },
    );
  }
}
