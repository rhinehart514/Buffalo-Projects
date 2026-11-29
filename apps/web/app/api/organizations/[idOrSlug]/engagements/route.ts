import { createOrganizationEngagementsHandlers } from "./handler";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface Context {
  params: Promise<{ idOrSlug: string }>;
}

/** GET /api/organizations/[id]/engagements: the Organization's engagements, for its team. */
export async function GET(request: Request, { params }: Context) {
  return createOrganizationEngagementsHandlers().read(
    request,
    (await params).idOrSlug,
  );
}

/** POST /api/organizations/[id]/engagements: propose, answer, accept, ask for changes, update, end or credit. */
export async function POST(request: Request, { params }: Context) {
  return createOrganizationEngagementsHandlers().act(
    request,
    (await params).idOrSlug,
  );
}
