import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { publishMilestone, getMilestones } from "@/services/milestoneService";

interface Params {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, { params }: Params) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  // Check if milestone exists
  const milestones = await getMilestones(decoded.uid);
  const milestone = milestones.find((m) => m.id === id);
  if (!milestone) {
    return NextResponse.json({ error: "Milestone not found" }, { status: 404 });
  }

  if (milestone.publishedAt) {
    return NextResponse.json({ message: "Already published" });
  }

  await publishMilestone(decoded.uid, id);

  return NextResponse.json({ success: true });
}
