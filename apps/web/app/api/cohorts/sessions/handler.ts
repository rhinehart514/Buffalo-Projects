import { NextResponse } from "next/server";

import type { PublishedEventRead } from "@/composition/publicReads";

export async function handlePublicCohortSessions(
  list: () => Promise<readonly PublishedEventRead[]>,
): Promise<Response> {
  try {
    return NextResponse.json(
      { data: await list() },
      {
        // Published sessions only; a short CDN window bounds unpublish delay.
        headers: {
          "Cache-Control":
            "public, max-age=60, s-maxage=60, stale-while-revalidate=300",
        },
      },
    );
  } catch {
    return NextResponse.json(
      { error: "Sessions are unavailable" },
      { status: 503, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
