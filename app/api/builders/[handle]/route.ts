import { NextResponse } from "next/server";

import { getBuilderByHandle } from "@/services/acceleratorService";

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
    // Strip sensitive fields
    const { email: _email, ...publicData } = builder;
    return NextResponse.json(publicData);
  } catch (err) {
    console.error("Error fetching builder:", err);
    return NextResponse.json(
      { error: "Failed to fetch builder" },
      { status: 500 },
    );
  }
}
