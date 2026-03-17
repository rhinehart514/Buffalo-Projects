import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { getBuilder } from "@/services/acceleratorService";

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const builder = await getBuilder(decoded.uid);
    if (!builder) {
      return NextResponse.json({ builder: null });
    }
    return NextResponse.json({ builder });
  } catch (err) {
    console.error("Error fetching builder:", err);
    return NextResponse.json(
      { error: "Failed to fetch builder" },
      { status: 500 },
    );
  }
}
