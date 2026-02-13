/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-argument */
import { NextResponse } from "next/server";

import {
  getAllStageProgress,
  completeQuest,
  approveStage,
} from "@/services/acceleratorService";
import type { Stage } from "@/types/accelerator";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const builderId = searchParams.get("builderId");

    if (!builderId) {
      return NextResponse.json(
        { error: "builderId is required" },
        { status: 400 },
      );
    }

    const stages = await getAllStageProgress(builderId);
    return NextResponse.json(stages);
  } catch (err) {
    console.error("Error fetching stages:", err);
    return NextResponse.json(
      { error: "Failed to fetch stages" },
      { status: 500 },
    );
  }
}

// Complete a quest
export async function PATCH(request: Request) {
  try {
    const { builderId, stage, questId, artifactUrl, notes } =
      await request.json();

    if (!builderId || !stage || !questId) {
      return NextResponse.json(
        { error: "builderId, stage, and questId are required" },
        { status: 400 },
      );
    }

    await completeQuest(builderId, stage as Stage, questId, {
      artifactUrl,
      notes,
    });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Error completing quest:", err);
    return NextResponse.json(
      { error: "Failed to complete quest" },
      { status: 500 },
    );
  }
}

// Approve a stage (pod lead only)
export async function POST(request: Request) {
  try {
    const { builderId, stage, approvedBy } = await request.json();

    if (!builderId || !stage || !approvedBy) {
      return NextResponse.json(
        { error: "builderId, stage, and approvedBy are required" },
        { status: 400 },
      );
    }

    await approveStage(builderId, stage as Stage, approvedBy);
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Error approving stage:", err);
    return NextResponse.json(
      { error: "Failed to approve stage" },
      { status: 500 },
    );
  }
}
