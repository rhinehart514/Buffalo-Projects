import {
  createAdminReadHandlers,
  defaultAdminReadDependencies,
} from "../../handlers";

import { verifyAdmin } from "@/services/http/adminAuth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** POST /api/admin/employer-reads/:id/revoke: close a link and take back what it published. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return createAdminReadHandlers(
    defaultAdminReadDependencies(verifyAdmin),
  ).revoke(request, (await params).id);
}
