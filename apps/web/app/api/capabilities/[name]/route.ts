import { CAPABILITIES, openKernel } from "@/capabilities/all";
import { getCapability, postCapability } from "@/capabilities/http";
import { authenticateRecord } from "@/projectRecord/http";
import { enforce, ipIdentifier } from "@/services/http/rateLimit";
import { enforceApiRateLimit } from "@/services/http/requestRateLimit";

export const dynamic = "force-dynamic";

interface Named {
  readonly params: Promise<{ readonly name: string }>;
}

/** GET and POST /api/capabilities/<name>: any capability, whichever it is. */
async function guarded(
  request: Request,
  { params }: Named,
  answer: typeof postCapability,
): Promise<Response> {
  const limit = await enforceApiRateLimit(request, undefined, { limit: 600 });
  if (!limit.allowed) {
    return limit.response;
  }
  const { name } = await params;
  const asked = CAPABILITIES.find((each) => each.name === name);
  const from = ipIdentifier(request);
  // Each of these reads somebody else's server, so it spends what the
  // records routes do.
  const limited = asked?.outside
    ? await enforce("api.public-records", from)
    : null;
  if (limited) {
    return limited;
  }
  // Who is asking matters only to what is somebody's own, or needs a yes.
  const who =
    asked && (asked.needs || asked.effect !== "reads")
      ? await authenticateRecord(request)
      : null;
  return answer(openKernel({ who, from }), name, request);
}

export const GET = (request: Request, named: Named) =>
  guarded(request, named, getCapability);
export const POST = (request: Request, named: Named) =>
  guarded(request, named, postCapability);
