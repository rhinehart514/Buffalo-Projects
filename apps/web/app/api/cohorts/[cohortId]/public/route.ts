import { readPublicCohort } from "../handler";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";
interface Params {
  params: Promise<{ cohortId: string }>;
}
export async function GET(
  _request: Request,
  { params }: Params,
): Promise<Response> {
  return readPublicCohort((await params).cohortId);
}
