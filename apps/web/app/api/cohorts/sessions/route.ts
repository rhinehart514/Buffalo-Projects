import { NextResponse } from "next/server";

import { listPublishedCohortSessions } from "@/composition/publicCohortSessions";

export const dynamic = "force-dynamic";
export async function GET() {
  try {
    return NextResponse.json({ data: await listPublishedCohortSessions() });
  } catch {
    return NextResponse.json(
      { error: "Sessions are unavailable" },
      { status: 503 },
    );
  }
}
