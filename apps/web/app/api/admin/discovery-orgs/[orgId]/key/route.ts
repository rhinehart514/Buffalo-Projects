import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/adminAuth";
import { reissueDiscoveryOrgKey } from "@/services/discoveryOrgAdminService";
import { logger } from "@/utils/logger";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ orgId: string }> },
) {
  if (!(await verifyAdmin(request))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: request.headers.has("Authorization") ? 403 : 401 });
  }
  try {
    const { orgId } = await params;
    const key = await reissueDiscoveryOrgKey(orgId);
    return key
      ? NextResponse.json(key)
      : NextResponse.json({ error: "Organization not found" }, { status: 404 });
  } catch (error) {
    logger.error("Failed to reissue Discovery organization key:", error);
    return NextResponse.json(
      { error: "Could not reissue the organization key" },
      { status: 500 },
    );
  }
}
