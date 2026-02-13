import { NextResponse } from "next/server";

import {
  getBuilderByHandle,
  getSubmissionsForBuilder,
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
    const submissions = await getSubmissionsForBuilder(builder.uid);
    return NextResponse.json(submissions);
  } catch (err) {
    console.error("Error fetching submissions:", err);
    return NextResponse.json(
      { error: "Failed to fetch submissions" },
      { status: 500 },
    );
  }
}
