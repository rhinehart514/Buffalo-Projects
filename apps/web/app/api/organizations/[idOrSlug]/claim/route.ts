import {
  createOrganizationClaimHandler,
  createOrganizationClaimStatusHandler,
} from "./handler";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

const postClaimRequest = createOrganizationClaimHandler();
const getClaimStatus = createOrganizationClaimStatusHandler();

interface ClaimRouteParams {
  readonly params: Promise<{ idOrSlug: string }>;
}

export async function GET(
  request: Request,
  { params }: ClaimRouteParams,
): Promise<Response> {
  const { idOrSlug } = await params;
  return getClaimStatus(request, idOrSlug);
}

export async function POST(
  request: Request,
  { params }: ClaimRouteParams,
): Promise<Response> {
  const { idOrSlug } = await params;
  return postClaimRequest(request, idOrSlug);
}
