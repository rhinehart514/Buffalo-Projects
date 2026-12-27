import { openKernel } from "@/capabilities/all";
import { getCapability, postCapability } from "@/capabilities/http";
import { enforceApiRateLimit } from "@/services/http/requestRateLimit";

export const dynamic = "force-dynamic";

interface Named {
  readonly params: Promise<{ readonly name: string }>;
}

/** GET and POST /api/lab/<name>: any open capability, whichever it is. */
async function guarded(
  request: Request,
  { params }: Named,
  answer: typeof postCapability,
): Promise<Response> {
  const limit = await enforceApiRateLimit(request, undefined, { limit: 600 });
  return limit.allowed
    ? answer(openKernel(), (await params).name, request)
    : limit.response;
}

export const GET = (request: Request, named: Named) =>
  guarded(request, named, getCapability);
export const POST = (request: Request, named: Named) =>
  guarded(request, named, postCapability);
