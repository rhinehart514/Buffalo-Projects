import { createTeamOrganizationHandlers } from "./handler";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface Context {
  params: Promise<{ teamId: string }>;
}

/** GET /api/teams/[teamId]/organization: what the team has added or corrected. */
export async function GET(request: Request, { params }: Context) {
  return createTeamOrganizationHandlers().read(request, (await params).teamId);
}
