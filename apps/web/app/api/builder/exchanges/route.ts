import { openExchangeSchema } from "@/exchanges/contracts";
import { recordRequest } from "@/exchanges/http";
import { listExchanges } from "@/exchanges/store";
import { BuilderCapError, builderCapResponse } from "@/lib/builderCaps";
import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { openExchangeAndAsk } from "@/organizations/askAboutRole";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/builder/exchanges: everything between this person and anyone else. */
export function GET(request: Request) {
  return recordRequest(request, async (uid) =>
    buildJson({ exchanges: await listExchanges(uid) }),
  );
}

/**
 * POST /api/builder/exchanges: open an ask, an application or an agreement.
 * An ask about a role the Organization no longer lists is refused in plain
 * words. A sent ask about a listed role joins its pool, and the first one
 * makes the Organization's reply link when someone holds its page.
 */
export function POST(request: Request) {
  return recordRequest(request, async (uid) => {
    const input = await readBuildBody(request, openExchangeSchema);
    try {
      const result = await openExchangeAndAsk(uid, input);
      if (result.kind === "no-project") {
        return buildJson({ error: "That project isn't one of yours." }, 404);
      }
      if (result.kind === "closed") {
        return buildJson(
          {
            error: `${result.employer} no longer lists this role, so there is nothing to ask. It has closed.`,
          },
          409,
        );
      }
      const { exchange, pooled } = result;
      return buildJson({ exchange, pooled }, 201);
    } catch (error) {
      // Naming a Grid entry makes its Work Project, which the limit can refuse.
      if (error instanceof BuilderCapError) {
        return builderCapResponse(error);
      }
      throw error;
    }
  });
}
