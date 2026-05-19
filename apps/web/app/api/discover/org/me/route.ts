import { NextResponse } from "next/server";

import { verifyDiscoveryOrgRequest } from "@/services/discoveryOrgService";

export async function GET(request: Request) {
  const identity = await verifyDiscoveryOrgRequest(request);
  if (!identity) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return NextResponse.json({ org: identity.org });
}
