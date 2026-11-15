import { createTeamOrganizationHandlers } from "../handler";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface Context {
  params: Promise<{ teamId: string }>;
}

/** POST /api/teams/[teamId]/organization/offerings: save, publish or close a role or event. */
export async function POST(request: Request, { params }: Context) {
  return createTeamOrganizationHandlers().offering(
    request,
    (await params).teamId,
  );
}
