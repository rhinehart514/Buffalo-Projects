import { z } from "zod";

import { updateDiscoveryOrg } from "@/discovery/discoveryOrgAdminService";
import { verifyAdmin } from "@/lib/http/adminAuth";
import { adminRejectionStatus } from "@/lib/http/adminPolicy";
import { readJsonBody } from "@/lib/http/body";
import { jsonResponse } from "@/lib/http/response";
import { logger } from "@/utils/logger";

const updateSchema = z
  .object({
    verified: z.boolean().optional(),
    mcpEnabled: z.boolean().optional(),
    queryLimit: z.number().int().min(1).max(1_000_000).optional(),
    resetQuota: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0);

export async function PATCH(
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
    const parsed = updateSchema.safeParse(await readJsonBody(request));
    if (!parsed.success) {
      return jsonResponse({ error: "Invalid update" }, { status: 400 });
    }
    const { orgId } = await params;
    const org = await updateDiscoveryOrg(orgId, parsed.data);
    return org
      ? jsonResponse({ org })
      : jsonResponse({ error: "Organization not found" }, { status: 404 });
  } catch (error) {
    logger.error("Failed to update Discovery organization:", error);
    return jsonResponse(
      { error: "Could not update the Discovery organization" },
      { status: 500 },
    );
  }
}
