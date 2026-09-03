import { createReviewOrganizationClaimHandler } from "../handler";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

const reviewClaim = createReviewOrganizationClaimHandler();

interface Params {
  readonly params: Promise<{ requestId: string }>;
}

export async function POST(
  request: Request,
  { params }: Params,
): Promise<Response> {
  const { requestId } = await params;
  return reviewClaim(request, requestId);
}
