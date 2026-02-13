/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { NextResponse } from "next/server";

import {
  createSubmission,
  getSubmissionsForPod,
} from "@/services/acceleratorService";
import type { Stage } from "@/types/accelerator";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const podId = searchParams.get("podId");
    const week = searchParams.get("week");

    if (!podId) {
      return NextResponse.json({ error: "podId is required" }, { status: 400 });
    }

    const submissions = await getSubmissionsForPod(
      podId,
      week ? parseInt(week, 10) : undefined,
    );
    return NextResponse.json(submissions);
  } catch (err) {
    console.error("Error fetching submissions:", err);
    return NextResponse.json(
      { error: "Failed to fetch submissions" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const {
      builderId,
      podId,
      stage,
      week,
      title,
      type,
      content,
      url,
      fileUrl,
    } = body;

    if (!builderId || !podId || !stage || !title || !type || !content) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 },
      );
    }

    const submission = await createSubmission({
      builderId,
      podId,
      stage: stage as Stage,
      week: week ?? 0,
      title,
      type,
      content,
      url,
      fileUrl,
    });

    return NextResponse.json(submission, { status: 201 });
  } catch (err) {
    console.error("Error creating submission:", err);
    return NextResponse.json(
      { error: "Failed to create submission" },
      { status: 500 },
    );
  }
}
