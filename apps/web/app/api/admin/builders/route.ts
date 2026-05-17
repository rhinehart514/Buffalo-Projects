/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-member-access */
import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/adminAuth";
import { listBuilders, createBuilder } from "@/services/acceleratorService";
import { logger } from "@/utils/logger";

export async function GET(request: Request) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const builders = await listBuilders();
    return NextResponse.json(builders);
  } catch (err) {
    logger.error("Error listing builders:", err);
    return NextResponse.json(
      { error: "Failed to list builders" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const data = await request.json();

    if (!data.uid || !data.name || !data.email || !data.track || !data.podId) {
      return NextResponse.json(
        { error: "uid, name, email, track, and podId are required" },
        { status: 400 },
      );
    }

    const builder = await createBuilder(data);
    return NextResponse.json(builder, { status: 201 });
  } catch (err) {
    logger.error("Error creating builder:", err);
    return NextResponse.json(
      { error: "Failed to create builder" },
      { status: 500 },
    );
  }
}
