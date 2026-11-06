import { reissueDiscoveryOrgKey } from "@/discovery/discoveryOrgAdminService";
import { verifyAdmin } from "@/lib/http/adminAuth";
import { adminRejectionStatus } from "@/lib/http/adminPolicy";
import { jsonResponse } from "@/lib/http/response";
import { logger } from "@/utils/logger";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ orgId: string }> },
) {
  if (!(await verifyAdmin(request))) {
    return jsonResponse(
      { error: "Unauthorized" },
      { status: adminRejectionStatus(request, "credential-present") },
    );
  }
  try {
    const { orgId } = await params;
    const key = await reissueDiscoveryOrgKey(orgId);
    return key
      ? jsonResponse(key)
      : jsonResponse({ error: "Organization not found" }, { status: 404 });
  } catch (error) {
    logger.error("Failed to reissue Discovery organization key:", error);
    return jsonResponse(
      { error: "Could not reissue the organization key" },
      { status: 500 },
    );
  }
}
