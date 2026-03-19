import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import {
  getBuilder,
  getPod,
  listBuildersByPod,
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

    const [pod, members, milestones] = await Promise.all([
      getPod(builder.podId),
      listBuildersByPod(builder.podId),
      getPodMilestones(builder.podId),
    ]);

    // Strip PII — pod members shouldn't see each other's emails
    const safeMembers = members.map(({ email: _email, ...rest }) => rest);

    return NextResponse.json({ pod, members: safeMembers, milestones });
  } catch (err) {
    console.error("Error fetching pod:", err);
    return NextResponse.json(
      { error: "Failed to fetch pod data" },
      { status: 500 },
    );
  }
}
