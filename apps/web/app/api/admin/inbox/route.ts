import { createAdminInboxHandlers } from "@/inbox/admin";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";

export async function GET(request: Request): Promise<Response> {
  return createAdminInboxHandlers().list(request);
}
