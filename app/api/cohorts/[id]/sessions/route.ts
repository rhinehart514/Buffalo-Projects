import { NextResponse } from "next/server";

import { getSessions, getSessionsByWeek } from "@/services/cohortService";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const weekParam = searchParams.get("week");

    const sessions =
      weekParam && !isNaN(Number(weekParam))
        ? await getSessionsByWeek(id, Number(weekParam))
        : await getSessions(id);

    return NextResponse.json({ sessions });
  } catch (err) {
    console.error("Error listing sessions:", err);
    return NextResponse.json(
      { error: "Failed to list sessions" },
      { status: 500 },
    );
  }
}
