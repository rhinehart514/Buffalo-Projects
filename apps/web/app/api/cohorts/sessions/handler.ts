import { NextResponse } from "next/server";

import type { PublishedEventRead } from "@/composition/publicReads";

export async function handlePublicCohortSessions(
  list: () => Promise<readonly PublishedEventRead[]>,
): Promise<Response> {
  try {
    return NextResponse.json({ data: await list() });
  } catch {
    return NextResponse.json(
      { error: "Sessions are unavailable" },
      { status: 503 },
    );
  }
}
