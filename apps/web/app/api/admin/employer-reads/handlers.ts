import { z } from "zod";

import type { PooledAsk } from "@/exchanges/pool";
import { listPooledAsks } from "@/exchanges/poolStore";
import { adminRejectionStatus } from "@/lib/http/adminPolicy";
import { parseJsonBody } from "@/lib/http/body";
import { jsonResponse } from "@/lib/http/response";
import { getSiteUrl } from "@/lib/siteOrigin";
import { createOrganizationAdjustments } from "@/organizations/adjustments";
import {
  readStatus,
  recipientDomain,
  type ReadStatus,
  type RecipientDomain,
} from "@/organizations/employerRead";
import {
  createEmployerRead,
  type CreateOutcome,
} from "@/organizations/employerReadComposition";
import {
  createEmployerReadStore,
  employerReadPath,
  type EmployerReadStore,
} from "@/organizations/employerReadStore";
import type { NetworkSubject } from "@/services/http/networkAuth";

/** What an operator sees of one link. The token is never stored, so it is never here. */
export interface ReadSummary {
  readonly id: string;
  readonly organizationSlug: string;
  readonly organizationName: string;
  readonly recipientEmail: string;
  readonly status: ReadStatus;
  /** Whether the recipient's email is on the Organization's own website domain. */
  readonly domain: RecipientDomain;
  readonly asked: number;
  readonly published: number;
  readonly createdAt: string;
  readonly expiresAt: string;
  readonly firstOpenedAt: string | null;
  readonly lastPublishedAt: string | null;
}

export interface AdminReadDependencies {
  readonly verify: (request: Request) => Promise<NetworkSubject | null>;
  readonly store: Pick<EmployerReadStore, "recent" | "revoke">;
  readonly pooled: () => Promise<PooledAsk[]>;
  readonly create: (input: {
    organizationSlug: string;
    recipientEmail: string;
    createdBy: string;
  }) => Promise<CreateOutcome>;
  readonly siteUrl: () => string;
  readonly now: () => Date;
  /** Takes the answers a revoked link gave back off the roles. */
  readonly withdrawAnswers: (
    organizationId: string,
    linkId: string,
  ) => Promise<number>;
}

export const defaultAdminReadDependencies = (
  verify: AdminReadDependencies["verify"],
): AdminReadDependencies => ({
  verify,
  store: createEmployerReadStore(),
  pooled: () => listPooledAsks(),
  create: (input) => createEmployerRead(input),
  siteUrl: getSiteUrl,
  now: () => new Date(),
  withdrawAnswers: (organizationId, linkId) =>
    createOrganizationAdjustments().withdrawLinkAnswers(organizationId, linkId),
});

const createSchema = z.object({
  organizationSlug: z.string().trim().min(1).max(160),
  recipientEmail: z.email(),
});

/**
 * The operator's side of an employer reply: who is waiting to hear, which
 * links are out and how far each got, a new link, a revoked one. Nothing is
 * sent from here; the operator copies the link and passes it on. It shows how
 * many people asked, never who.
 */
export function createAdminReadHandlers(dependencies: AdminReadDependencies) {
  const refuse = (request: Request) =>
    jsonResponse(
      { error: "Unauthorized" },
      { status: adminRejectionStatus(request, "unauthorized") },
    );

  return {
    async list(request: Request) {
      if (!(await dependencies.verify(request))) {
        return refuse(request);
      }
      const now = dependencies.now();
      const waiting = new Map<
        string,
        { organizationName: string; waiting: number; answered: number }
      >();
      const [pooled, recent] = await Promise.all([
        dependencies.pooled(),
        dependencies.store.recent(),
      ]);
      for (const ask of pooled) {
        const known = waiting.get(ask.organizationSlug) ?? {
          organizationName: ask.organizationName,
          waiting: 0,
          answered: 0,
        };
        if (ask.answer === null) {
          known.waiting += 1;
        } else {
          known.answered += 1;
        }
        waiting.set(ask.organizationSlug, known);
      }
      const reads: ReadSummary[] = recent.map(({ id, link }) => ({
        id,
        organizationSlug: link.organizationSlug,
        organizationName: link.organizationName,
        recipientEmail: link.recipientEmail,
        status: readStatus(link, now),
        domain: recipientDomain(link.recipientEmail, link.siteDomain),
        asked: Math.min(link.questions.length, 8),
        published: Object.keys(link.published).length,
        createdAt: link.createdAt,
        expiresAt: link.expiresAt,
        firstOpenedAt: link.firstOpenedAt,
        lastPublishedAt: link.lastPublishedAt,
      }));
      return jsonResponse({
        employers: [...waiting]
          .map(([organizationSlug, counts]) => ({
            organizationSlug,
            ...counts,
          }))
          .sort((a, b) => b.waiting - a.waiting),
        reads,
      });
    },

    async create(request: Request) {
      const operator = await dependencies.verify(request);
      if (!operator) {
        return refuse(request);
      }
      const body = await parseJsonBody(request, createSchema).catch(() => null);
      if (!body) {
        return jsonResponse({ error: "Invalid request" }, { status: 400 });
      }
      const outcome = await dependencies.create({
        ...body,
        createdBy: operator.uid,
      });
      if (outcome.kind === "no-organization") {
        return jsonResponse(
          { error: "No such organization." },
          { status: 404 },
        );
      }
      if (outcome.kind === "nothing-to-ask") {
        return jsonResponse(
          { error: "Nothing to ask this organization about." },
          { status: 409 },
        );
      }
      return jsonResponse(
        {
          url: `${dependencies.siteUrl()}${employerReadPath(outcome.token)}`,
          asked: outcome.asked,
          optional: outcome.optional,
        },
        { status: 201 },
      );
    },

    async revoke(request: Request, id: string) {
      if (!(await dependencies.verify(request))) {
        return refuse(request);
      }
      const organizationId = await dependencies.store.revoke(
        id,
        dependencies.now(),
      );
      if (!organizationId) {
        return jsonResponse(
          { error: "No open link with that id." },
          { status: 404 },
        );
      }
      // A revoked link withdraws what it said, wherever the answer lives.
      await dependencies.withdrawAnswers(organizationId, id);
      return jsonResponse({ revoked: true });
    },
  };
}
