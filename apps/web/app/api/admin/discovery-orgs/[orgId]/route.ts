import { NextResponse } from "next/server";
import { z } from "zod";

import { verifyAdmin } from "@/lib/adminAuth";
import { updateDiscoveryOrg } from "@/services/discoveryOrgAdminService";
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
    return NextResponse.json({ error: "Unauthorized" }, { status: request.headers.has("Authorization") ? 403 : 401 });
  }
  try {
    const parsed = updateSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update" }, { status: 400 });
    }
    const { orgId } = await params;
    const org = await updateDiscoveryOrg(orgId, parsed.data);
    return org
      ? NextResponse.json({ org })
      : NextResponse.json({ error: "Organization not found" }, { status: 404 });
  } catch (error) {
    logger.error("Failed to update Discovery organization:", error);
    return NextResponse.json(
      { error: "Could not update the Discovery organization" },
      { status: 500 },
    );
  }
}
