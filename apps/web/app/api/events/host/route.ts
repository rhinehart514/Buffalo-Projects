import { projectSpotFor } from "@/composition/projectNights";
import {
  createHostRequestHandler,
  productionHostRequestDeps,
} from "@/inbox/hostRequestHandler";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const handler = createHostRequestHandler(
  productionHostRequestDeps(
    async (uid, projectId) => (await projectSpotFor(uid, projectId)) !== null,
  ),
);

/** Where this person's requests to host stand. */
export async function GET(request: Request) {
  return handler.GET(request);
}

/** Ask to host an event; it goes live only once it's reviewed. */
export async function POST(request: Request) {
  return handler.POST(request);
}
