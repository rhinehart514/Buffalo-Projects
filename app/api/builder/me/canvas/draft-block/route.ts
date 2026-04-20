import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";

const BLOCK_KEYS = [
  "whoIServe",
  "whatIShip",
  "howIMeasure",
  "whoVerifies",
  "whatsNext",
] as const;

type BlockKey = (typeof BLOCK_KEYS)[number];

export async function POST(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as { blockKey?: string };
  if (!body.blockKey || !BLOCK_KEYS.includes(body.blockKey as BlockKey)) {
    return NextResponse.json(
      { error: "blockKey must be one of: " + BLOCK_KEYS.join(", ") },
      { status: 400 },
    );
  }

  return NextResponse.json(
    {
      error:
        "Coach Agent not yet implemented. Draft will be available in a future release.",
    },
    { status: 501 },
  );
}
