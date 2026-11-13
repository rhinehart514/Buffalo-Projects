import { builderRequest } from "@/builders/request";
import { enforce } from "@/lib/http/rateLimit";
import { buildJson } from "@/lib/http/response";
import { readProfile } from "@/profile/read";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/builder/profile: everything the signed-in person's Profile draws,
 * in one read (projects and checks, exchanges, wants, papers, roles, events,
 * team, notices). One request per load, metered per person at the read budget
 * rather than per address and path.
 */
export function GET(request: Request) {
  return builderRequest(
    request,
    async (uid) => {
      const limited = await enforce("api.read", uid);
      if (limited) {
        return limited;
      }
      return buildJson(await readProfile(uid));
    },
    {
      credentials: "session-or-key",
      discloseForbidden: true,
      invalidMessage: "Invalid request",
      unavailableMessage: "Unable to complete this operation.",
      logPrefix: "[profile] read failed",
    },
    // The per-person budget above replaces the shared per-path one.
    { limit: () => Promise.resolve({ allowed: true }) },
  );
}
