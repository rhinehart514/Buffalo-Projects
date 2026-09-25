import { createAdminEventHandlers } from "./handler";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export async function GET(request: Request): Promise<Response> {
  return createAdminEventHandlers().list(request);
}

export async function POST(request: Request): Promise<Response> {
  return createAdminEventHandlers().save(request);
}
