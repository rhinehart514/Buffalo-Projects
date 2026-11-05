import { CACHE_CONTROL } from "@/lib/http/cache";
import { httpResponse, redirectResponse } from "@/lib/http/response";
import { OrganizationTeamError } from "@/organizations/managementErrors";

interface OfferingGoDependencies {
  /** Null when allowed; otherwise the limiter's refusal. */
  readonly limit: (request: Request) => Promise<Response | null>;
  /** Counts the click and returns the offering's destination URL. */
  readonly follow: (idOrSlug: string, offeringId: string) => Promise<string>;
}

/**
 * Each follow is a Firestore transaction that bumps a public click count, so
 * the per-IP budget is spent before it runs.
 */
export function createOfferingGoHandler({
  limit,
  follow,
}: OfferingGoDependencies) {
  return async function GET(
    request: Request,
    { params }: { params: Promise<{ idOrSlug: string; offeringId: string }> },
  ) {
    const limited = await limit(request);
    if (limited) {
      return httpResponse("Too many clicks. Try again in a few minutes.", {
        status: limited.status,
        headers: {
          "Cache-Control": CACHE_CONTROL.noStore,
          "Retry-After": limited.headers.get("Retry-After") ?? "60",
        },
      });
    }
    try {
      const { idOrSlug, offeringId } = await params;
      return redirectResponse(await follow(idOrSlug, offeringId), {
        status: 303,
        headers: {
          "Cache-Control": CACHE_CONTROL.noStore,
          "Referrer-Policy": "no-referrer",
          "X-Robots-Tag": "noindex",
        },
      });
    } catch (error) {
      return httpResponse(
        error instanceof OrganizationTeamError
          ? error.message
          : "This offering could not be opened. Try again.",
        {
          status: error instanceof OrganizationTeamError ? error.status : 503,
          headers: { "Cache-Control": CACHE_CONTROL.noStore },
        },
      );
    }
  };
}
