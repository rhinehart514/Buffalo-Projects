import {
  createAdminReadHandlers,
  defaultAdminReadDependencies,
} from "./handlers";

import { verifyAdmin } from "@/services/http/adminAuth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const handlers = () =>
  createAdminReadHandlers(defaultAdminReadDependencies(verifyAdmin));

/** GET /api/admin/employer-reads: who is waiting to hear, and the links out. */
export const GET = (request: Request) => handlers().list(request);

/** POST /api/admin/employer-reads: make one link for an Organization. Nothing is sent. */
export const POST = (request: Request) => handlers().create(request);
