import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { getVouchesForBuilder } from "@/services/acceleratorService";
import { logger } from "@/utils/logger";

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const vouches = await getVouchesForBuilder(decoded.uid);
    return NextResponse.json({ vouches });
  } catch (err) {
    logger.error("Error fetching vouches:", err);
    return NextResponse.json(
      { error: "Failed to fetch vouches" },
      { status: 500 },
    );
  }
}
