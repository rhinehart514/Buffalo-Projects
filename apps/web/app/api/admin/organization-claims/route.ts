import { createListOrganizationClaimsHandler } from "./handler";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

const listClaims = createListOrganizationClaimsHandler();

export async function GET(request: Request): Promise<Response> {
  return listClaims(request);
}
