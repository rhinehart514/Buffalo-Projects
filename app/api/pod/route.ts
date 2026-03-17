import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import {
  getBuilder,
  getPod,
  listBuilders,
  getPodMilestones,
} from "@/services/acceleratorService";

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const builder = await getBuilder(decoded.uid);
    if (!builder || !builder.podId) {
      return NextResponse.json({ pod: null, members: [], milestones: [] });
    }

    const [pod, allBuilders, milestones] = await Promise.all([
      getPod(builder.podId),
      listBuilders(builder.cohort),
      getPodMilestones(builder.podId),
    ]);

    const members = allBuilders.filter((b) => b.podId === builder.podId);

    return NextResponse.json({ pod, members, milestones });
  } catch (err) {
    console.error("Error fetching pod:", err);
    return NextResponse.json(
      { error: "Failed to fetch pod data" },
      { status: 500 },
    );
  }
}
