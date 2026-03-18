import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import {
  getBuilder,
  getMatchedOpportunities,
} from "@/services/acceleratorService";

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const builder = await getBuilder(decoded.uid);
    const tags = builder?.tags ?? [];
    const opportunities = await getMatchedOpportunities(tags);
    return NextResponse.json({ opportunities, builderTags: tags });
  } catch (err) {
    console.error("Error fetching opportunities:", err);
    return NextResponse.json(
      { error: "Failed to fetch opportunities" },
      { status: 500 },
    );
  }
}
