import { openExchangeSchema } from "@/exchanges/contracts";
import { recordRequest } from "@/exchanges/http";
import { joinPool } from "@/exchanges/poolStore";
import { createExchange, listExchanges } from "@/exchanges/store";
import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import {
  isRoleOpen,
  startEmployerReadOnAsk,
} from "@/organizations/employerReadComposition";
import { firstAskDependencies } from "@/organizations/employerReadDelivery";
import { logger } from "@/utils/logger";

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
    const slug = input.with.organizationSlug;
    const jobId = input.about?.jobId;
    const asksEmployer =
      input.kind === "ask" && input.sent && slug !== undefined && !!jobId;
    const open =
      asksEmployer && slug && jobId
        ? await isRoleOpen({ organizationSlug: slug, jobId })
        : null;
    if (open === false) {
      return buildJson(
        {
          error: `${input.with.name} no longer lists this role, so there is nothing to ask. It has closed.`,
        },
        409,
      );
    }
    const exchange = await createExchange(uid, input);
    // Pooled only counts when the Organization has a page to ask from.
    const pooled =
      (input.sent ? await joinPool(uid, exchange) : false) && open === true;
    if (pooled && slug && jobId) {
      try {
        const outcome = await startEmployerReadOnAsk(
          { organizationSlug: slug, jobId },
          firstAskDependencies(),
        );
        logger.info("Employer reply on first ask", {
          organization: slug,
          outcome: outcome.kind,
          delivery: outcome.kind === "made" ? outcome.delivery : null,
        });
      } catch {
        // The ask stands; the operator still sees the people waiting.
        logger.error("Employer reply on first ask failed", {
          organization: slug,
        });
      }
    }
    return buildJson({ exchange, pooled }, 201);
  });
}
