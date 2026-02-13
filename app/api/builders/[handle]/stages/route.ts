import { NextResponse } from "next/server";

import {
  getBuilderByHandle,
  getAllStageProgress,
} from "@/services/acceleratorService";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ handle: string }> },
) {
  try {
    const { handle } = await params;
    const builder = await getBuilderByHandle(handle);
    if (!builder) {
      return NextResponse.json({ error: "Builder not found" }, { status: 404 });
    }
    const stages = await getAllStageProgress(builder.uid);
    return NextResponse.json(stages);
  } catch (err) {
    console.error("Error fetching stages:", err);
    return NextResponse.json(
      { error: "Failed to fetch stages" },
      { status: 500 },
    );
  }
}
