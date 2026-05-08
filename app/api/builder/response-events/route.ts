import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { getResponseEvents } from "@/services/launchControlService";
import { logger } from "@/utils/logger";

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const responseEvents = await getResponseEvents(decoded.uid);
    return NextResponse.json({ responseEvents });
  } catch (err) {
    logger.error("Error fetching response events:", err);
    return NextResponse.json(
      { error: "Failed to fetch response events" },
      { status: 500 },
    );
  }
}
