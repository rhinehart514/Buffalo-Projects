import { GET as readPublicCohort } from "../route";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

interface Params {
  params: Promise<{ cohortId: string }>;
}

/** Canonical public-summary endpoint; the parent route remains an id/slug compatibility read. */
export async function GET(
  request: Request,
  context: Params,
): Promise<Response> {
  return readPublicCohort(request, context);
}
