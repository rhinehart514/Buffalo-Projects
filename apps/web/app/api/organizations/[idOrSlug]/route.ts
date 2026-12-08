import { createPublicOrganizationHandler } from "./handler";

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
  _request: Request,
  { params }: Params,
): Promise<Response> {
  const { idOrSlug } = await params;
  return getOrganization(idOrSlug);
}
