import { CAPABILITIES, openKernel } from "@/capabilities/all";
import { getCapability, postCapability } from "@/capabilities/http";
import { CannotCall } from "@/kernel/contract";
import { isTrustedSiteOrigin } from "@/lib/http/origin";
import { getSiteUrl } from "@/lib/siteOrigin";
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
  // Who is asking matters only to what is somebody's own, or changes something.
  const matters = asked && (asked.needs || asked.effect !== "reads");
  return answer(
    openKernel({
      who: matters ? await authenticateRecord(request) : null,
      from: matters ? addressOf(request) : null,
      // Whatever it is inside of, reading somebody else's server spends what
      // the records routes do.
      beforeOutside: async () => {
        const limited = await enforce(
          "api.public-records",
          ipIdentifier(request),
        );
        if (limited) {
          throw new CannotCall(
            limited.status === 429 ? "too-many" : "unavailable",
            "Too many lookups in the public records just now. Try again in a minute.",
          );
        }
      },
    }),
    name,
    request,
  );
}

/**
 * The address a change counts against: one of our own pages, or a script. A
 * browser on somebody else's site has none, so no page elsewhere can spend a
 * visitor's budget.
 */
function addressOf(request: Request): string | null {
  const ours =
    !request.headers.has("origin") ||
    isTrustedSiteOrigin(
      request,
      getSiteUrl(),
      process.env.NODE_ENV === "production",
    );
  return ours ? ipIdentifier(request) : null;
}

export const GET = (request: Request, named: Named) =>
  guarded(request, named, getCapability);
export const POST = (request: Request, named: Named) =>
  guarded(request, named, postCapability);
