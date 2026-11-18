import { createOrganizationCreditsHandlers } from "./handler";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface Context {
  params: Promise<{ idOrSlug: string }>;
}

/** GET /api/organizations/[id]/credits: builders waiting on the Organization's word. */
export async function GET(request: Request, { params }: Context) {
  return createOrganizationCreditsHandlers().read(
    request,
    (await params).idOrSlug,
  );
}

/** POST /api/organizations/[id]/credits: Confirm, Decline or Withdraw one. */
export async function POST(request: Request, { params }: Context) {
  return createOrganizationCreditsHandlers().act(
    request,
    (await params).idOrSlug,
  );
}
