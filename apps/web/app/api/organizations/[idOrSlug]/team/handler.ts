import { ZodError } from "zod";

import { readJsonRecord } from "@/lib/http/body";
import { privateNoStoreJson as privateJson } from "@/lib/http/noStoreJson";
import { createOrganizationAdjustments } from "@/organizations/adjustments";
import {
  agentJobPostingOpen,
  createAgentPosting,
} from "@/organizations/agentPosting";
import {
  OrganizationCapabilityError,
  updateOrganizationAuthoredFields,
} from "@/organizations/capabilities";
import { invalidateOrganizationProjection } from "@/organizations/invalidation";
import { OrganizationTeamError } from "@/organizations/managementErrors";
import { createOrganizationOfferings } from "@/organizations/offerings";
import { readTeamOnPage } from "@/organizations/teamOnPage";
import {
  teamOnPageCommandSchema,
  type DescribeCommand,
} from "@/organizations/teamOnPageContracts";
import {
  verifyNetworkSubject,
  type NetworkSubject,
} from "@/services/http/networkAuth";
import { enforceApiRateLimit } from "@/services/http/requestRateLimit";
import {
  agentPostingHolder,
  postingAgentsOf,
} from "@/teams/agentPostingHolder";

/** What the page's team routes read and write, so tests can stand in for storage. */
export interface TeamOnPageDependencies {
  readonly authenticate: (request: Request) => Promise<NetworkSubject | null>;
  readonly rateLimit: typeof enforceApiRateLimit;
  readonly read: typeof readTeamOnPage;
  readonly answer: ReturnType<typeof createOrganizationAdjustments>["answer"];
  readonly adjust: ReturnType<typeof createOrganizationAdjustments>["save"];
  readonly offering: ReturnType<typeof createOrganizationOfferings>["mutate"];
  readonly describe: (
    organizationId: string,
    subject: NetworkSubject,
    command: DescribeCommand,
  ) => Promise<void>;
  /** Null while agents keeping jobs current is closed. */
  readonly agents: {
    readonly posting: ReturnType<typeof createAgentPosting>;
    readonly own: typeof postingAgentsOf;
  } | null;
}

/** The website and links as stored: empty text is nothing said. */
export function authoredFields(command: DescribeCommand) {
  const website = command.website?.trim() || null;
  return {
    authoredDescription: command.description?.trim() || null,
    canonicalWebsite: website
      ? /^https?:\/\//iu.test(website)
        ? website
        : `https://${website}`
      : null,
    authoredLinks: command.links,
  };
}

const defaults = (): TeamOnPageDependencies => {
  const adjustments = createOrganizationAdjustments();
  const offerings = createOrganizationOfferings();
  return {
    agents: agentJobPostingOpen()
      ? {
          posting: createAgentPosting(agentPostingHolder()),
          own: postingAgentsOf,
        }
      : null,
    authenticate: verifyNetworkSubject,
    rateLimit: enforceApiRateLimit,
    read: readTeamOnPage,
    answer: adjustments.answer,
    adjust: adjustments.save,
    offering: offerings.mutate,
    describe: async (organizationId, subject, command) => {
      if (!subject.emailVerified || !subject.email) {
        throw new OrganizationTeamError(
          "Verify your email before changing the page.",
          403,
        );
      }
      const result = await updateOrganizationAuthoredFields(
        organizationId,
        { subjectId: subject.uid, kind: "person" },
        authoredFields(command),
        {
          expectedRevision: command.expectedRevision,
          reason: "Changed on the organization's page by its team",
        },
      );
      invalidateOrganizationProjection(result.organization);
    },
  };
};

function failure(error: Error): Response {
  if (error instanceof OrganizationTeamError) {
    return privateJson({ error: error.message }, error.status);
  }
  if (error instanceof OrganizationCapabilityError) {
    return error.code === "revision_conflict"
      ? privateJson(
          { error: "Someone changed this just now. Reload before saving." },
          409,
        )
      : error.code === "invalid_input"
        ? privateJson({ error: "Check what you entered and try again." }, 400)
        : privateJson({ error: "Organization unavailable." }, 404);
  }
  if (error instanceof ZodError) {
    return privateJson({ error: "Check what you entered and try again." }, 400);
  }
  throw error;
}

/**
 * The Organization's page, as its own people work on it. Every call is
 * checked against grants (ADR 0006): a person without one is told nothing
 * exists here, so the page stays exactly what visitors see.
 */
export function createTeamOnPageHandlers(
  overrides: Partial<TeamOnPageDependencies> = {},
) {
  const deps = { ...defaults(), ...overrides };
  const hidden = () => privateJson({ error: "Not found" }, 404);

  /** GET: the team's view of its page, or 404 for anyone without a grant. */
  async function read(request: Request, organizationId: string) {
    const subject = await deps.authenticate(request);
    if (!subject) {
      return privateJson({ error: "Sign in first." }, 401);
    }
    try {
      const record = await deps.read(organizationId, subject);
      if (!record) {
        return hidden();
      }
      return privateJson({
        record: deps.agents
          ? {
              ...record,
              agentJobs: await deps.agents.posting.view(
                organizationId,
                subject,
                await deps.agents.own(subject.uid),
              ),
            }
          : record,
      });
    } catch (error) {
      return failure(error instanceof Error ? error : new Error(String(error)));
    }
  }

  /** POST: answer a role, correct one, post one, or change what the page says. */
  async function act(request: Request, organizationId: string) {
    const subject = await deps.authenticate(request);
    if (!subject) {
      return privateJson({ error: "Sign in first." }, 401);
    }
    const limit = await deps.rateLimit(request, `team-on-page:${subject.uid}`);
    if (!limit.allowed) {
      return limit.response ?? privateJson({ error: "Too many requests" }, 429);
    }
    try {
      const command = teamOnPageCommandSchema.parse(
        await readJsonRecord(request),
      );
      switch (command.do) {
        case "answer": {
          const [adjustment] = await deps.answer(
            organizationId,
            { kind: "team", subject },
            [command.answer],
          );
          return privateJson({ adjustment: adjustment ?? null });
        }
        case "adjust":
          return privateJson({
            adjustment: await deps.adjust(
              organizationId,
              subject,
              command.adjust,
            ),
          });
        case "offering":
          return privateJson({
            offering: await deps.offering(
              organizationId,
              subject,
              command.offering,
            ),
          });
        case "describe":
          await deps.describe(organizationId, subject, command.describe);
          return privateJson({ ok: true });
        case "agent":
          if (!deps.agents) {
            return hidden();
          }
          await deps.agents.posting.turn(
            organizationId,
            subject,
            command.agent.keyId,
            command.agent.on,
          );
          return privateJson({ ok: true });
        case "undo":
          if (!deps.agents) {
            return hidden();
          }
          await deps.agents.posting.undo(
            organizationId,
            subject,
            command.changeId,
          );
          return privateJson({ ok: true });
      }
    } catch (error) {
      return failure(error instanceof Error ? error : new Error(String(error)));
    }
  }

  return { read, act };
}
