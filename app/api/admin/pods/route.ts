/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-argument */
import { NextResponse } from "next/server";

import { createPod, listPods, addToPod } from "@/services/acceleratorService";

// TODO: Add auth middleware — check for admin role
export async function GET() {
  try {
    const pods = await listPods();
    return NextResponse.json(pods);
  } catch (err) {
    console.error("Error listing pods:", err);
    return NextResponse.json({ error: "Failed to list pods" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { name, leadId, memberIds } = await request.json();

    if (!name || !leadId) {
      return NextResponse.json(
        { error: "name and leadId are required" },
        { status: 400 },
      );
    }

    const pod = await createPod({
      name,
      leadId,
      memberIds: memberIds ?? [],
    });

    return NextResponse.json(pod, { status: 201 });
  } catch (err) {
    console.error("Error creating pod:", err);
    return NextResponse.json(
      { error: "Failed to create pod" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const { podId, builderId } = await request.json();

    if (!podId || !builderId) {
      return NextResponse.json(
        { error: "podId and builderId are required" },
        { status: 400 },
      );
    }

    await addToPod(podId, builderId);
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Error adding to pod:", err);
    return NextResponse.json(
      { error: "Failed to add member to pod" },
      { status: 500 },
    );
  }
}
