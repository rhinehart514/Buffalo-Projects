import { createPublicOrganizationHandler } from "./handler";

import { ensureOrganizationRecord } from "@/lib/organizationRecordSync";
import { logFeedRead } from "@/ops/mcpUsage";
import { findPublicOrganization } from "@/organizations/capabilities";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

const getOrganization = createPublicOrganizationHandler({
  findOrganization: (input) => findPublicOrganization(input),
});

interface Params {
  params: Promise<{ idOrSlug: string }>;
}

export async function GET(
  request: Request,
  { params }: Params,
): Promise<Response> {
  // One endpoint name for every organization, so the count is of the API.
  logFeedRead(request, "/api/organizations");
  const [, { idOrSlug }] = await Promise.all([
    ensureOrganizationRecord(),
    params,
  ]);
  return getOrganization(idOrSlug);
}
