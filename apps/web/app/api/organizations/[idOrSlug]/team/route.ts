import { createTeamOnPageHandlers } from "./handler";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface Context {
  params: Promise<{ idOrSlug: string }>;
}

/** GET /api/organizations/[id]/team: the page as its team works on it. */
export async function GET(request: Request, { params }: Context) {
  return createTeamOnPageHandlers().read(request, (await params).idOrSlug);
}

/** POST /api/organizations/[id]/team: one change from the page's controls. */
export async function POST(request: Request, { params }: Context) {
  return createTeamOnPageHandlers().act(request, (await params).idOrSlug);
}
