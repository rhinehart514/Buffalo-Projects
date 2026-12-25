import "server-only";

import type { Exchange, OpenExchange } from "@/exchanges/contracts";
import { joinPool } from "@/exchanges/poolStore";
import { createExchange } from "@/exchanges/store";
import {
  isRoleOpen,
  startEmployerReadOnAsk,
} from "@/organizations/employerReadComposition";
import { firstAskDependencies } from "@/organizations/employerReadDelivery";
import { ownsProject } from "@/projectRecord/owned";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

export type AskAboutRoleResult =
  | { kind: "closed"; employer: string }
  | { kind: "no-project" }
  | { kind: "asked"; exchange: Exchange; pooled: boolean };

/**
 * Open an exchange for a person. One about a project names a project record
 * the person owns; any other project is refused. An ask about a role the
 * Organization no longer lists is refused. A sent ask about a listed role joins its pool, and
 * the first one makes the Organization's reply link and, with sending on and
 * someone on its page, emails it. Nothing here sends anything new: this is
 * the one path `POST /api/builder/exchanges` and the email door both take.
 */
export async function openExchangeAndAsk(
  uid: string,
  input: OpenExchange,
): Promise<AskAboutRoleResult> {
  const slug = input.with.organizationSlug;
  const jobId = input.about?.jobId;
  const asksEmployer =
    input.kind === "question" && input.sent && slug !== undefined && !!jobId;
  const open =
    asksEmployer && slug && jobId
      ? await isRoleOpen({ organizationSlug: slug, jobId })
      : null;
  if (open === false) {
    return { kind: "closed", employer: input.with.name };
  }
  const named = input.about?.projectId;
  if (named && !(await ownsProject(adminDb, uid, named))) {
    return { kind: "no-project" };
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
  return { kind: "asked", exchange, pooled };
}
