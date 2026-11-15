import { createTeamOrganizationHandlers } from "../handler";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface Context {
  params: Promise<{ teamId: string }>;
}

/** PUT /api/teams/[teamId]/organization/adjustments: correct a listed role or event. */
export async function PUT(request: Request, { params }: Context) {
  return createTeamOrganizationHandlers().adjust(
    request,
    (await params).teamId,
  );
}
