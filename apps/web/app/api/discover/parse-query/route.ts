import { NextResponse } from "next/server";

import { parseDiscoveryQuery } from "@/services/discoverySearchService";
import { logger } from "@/utils/logger";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { query?: unknown };
    if (typeof body.query !== "string" || !body.query.trim()) {
      return NextResponse.json({ error: "query is required" }, { status: 400 });
    }

    const filters = await parseDiscoveryQuery(body.query);
    return NextResponse.json({ filters });
  } catch (err) {
    logger.error("Error parsing discovery query:", err);
    return NextResponse.json(
      { error: "Failed to parse query" },
      { status: 500 },
    );
  }
}
