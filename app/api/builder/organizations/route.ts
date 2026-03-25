import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { getOrganizationsForUser } from "@/services/acceleratorService";

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const organizations = await getOrganizationsForUser(decoded.uid);
    return NextResponse.json({ organizations });
  } catch (err) {
    console.error("Error fetching organizations:", err);
    return NextResponse.json(
      { error: "Failed to fetch organizations" },
      { status: 500 },
    );
  }
}
