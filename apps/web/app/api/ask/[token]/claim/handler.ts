import { privateNoStoreJson as privateJson } from "@/lib/http/noStoreJson";
import { organizationPath } from "@/lib/pagePaths";
import { findPublicOrganization } from "@/organizations/capabilities";
import { createOrganizationClaimRequestStore } from "@/organizations/claimRequests";
import { createEmployerReadStore } from "@/organizations/employerReadStore";
import {
  claimFromReply,
  type ReplyClaimDependencies,
  type ReplyClaimOutcome,
} from "@/organizations/replyClaim";
import {
  verifyNetworkSubject,
  type NetworkSubject,
} from "@/services/http/networkAuth";
import { enforceApiRateLimit } from "@/services/http/requestRateLimit";
import { joinOrganizationTeam } from "@/teams/store";
import { logger } from "@/utils/logger";

export interface ReplyClaimRouteDependencies extends ReplyClaimDependencies {
  readonly authenticate: (request: Request) => Promise<NetworkSubject | null>;
  readonly rateLimit: typeof enforceApiRateLimit;
  /** Puts whoever was granted the page on the team that speaks for it. */
  readonly joinTeam: typeof joinOrganizationTeam;
}

const defaults = (): ReplyClaimRouteDependencies => {
  const reads = createEmployerReadStore();
  return {
    authenticate: verifyNetworkSubject,
    rateLimit: enforceApiRateLimit,
    joinTeam: joinOrganizationTeam,
    openLink: (token) => reads.open(token),
    findOrganization: (slug) => findPublicOrganization({ idOrSlug: slug }),
    store: createOrganizationClaimRequestStore(),
    now: () => new Date(),
  };
};

const STATUS: Record<ReplyClaimOutcome["kind"], number> = {
  closed: 410,
  "answer-first": 409,
  "verify-email": 403,
  held: 409,
  granted: 200,
  pending: 202,
};

const MESSAGE: Record<ReplyClaimOutcome["kind"], string> = {
  closed: "This link has closed. Ask whoever sent it for a new one.",
  "answer-first": "Publish an answer first. The page goes to whoever answered.",
  "verify-email": "Verify your email first, then try again.",
  held: "Someone already holds this page. Ask them to add you.",
  granted: "The page is yours.",
  pending: "Your name is on it. We confirm it within a day.",
};

/** POST /api/ask/:token/claim: whoever answered puts their name on the page. */
export function createReplyClaimHandler(
  dependencies: Partial<ReplyClaimRouteDependencies> = {},
) {
  return async function claim(
    request: Request,
    token: string,
  ): Promise<Response> {
    const resolved = { ...defaults(), ...dependencies };
    const subject = await resolved.authenticate(request);
    if (!subject) {
      return privateJson({ error: "Sign in to put your name on it." }, 401);
    }
    const limited = await resolved.rateLimit(
      request,
      `organization-claim:${subject.uid}`,
    );
    if (!limited.allowed) {
      return (
        limited.response ?? privateJson({ error: "Too many requests" }, 429)
      );
    }
    const outcome = await claimFromReply(
      token,
      {
        uid: subject.uid,
        email: subject.email ?? null,
        emailVerified: subject.emailVerified === true,
      },
      resolved,
    );
    // The page is theirs: they join its team and land on the page, where the
    // team's controls for its roles and events are. A failure here never
    // takes the grant back.
    if (outcome.kind === "granted") {
      try {
        await resolved.joinTeam({
          organizationId: outcome.organizationId,
          name: outcome.organizationName,
          uid: subject.uid,
        });
      } catch (error) {
        logger.warn("Organization team not joined after a granted claim", {
          organizationId: outcome.organizationId,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }
    const body =
      outcome.kind === "granted" || outcome.kind === "pending"
        ? {
            status: outcome.kind,
            message: MESSAGE[outcome.kind],
            href: organizationPath(outcome.organizationSlug),
          }
        : { error: MESSAGE[outcome.kind] };
    return privateJson(body, STATUS[outcome.kind]);
  };
}
