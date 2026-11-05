import "server-only";

import { recordActionSchema, startActionSchema } from "./contracts";
import {
  authenticatedOpportunityRequest,
  type OpportunityRequestPorts,
} from "./http";
import {
  startAction,
  listActionJourneys,
  matchActionProjects,
  recordActionProgress,
  readStarter,
  readActionBrief,
  getActionScoreboard,
  reviewActionOutcome,
  outcomeReviewSchema,
} from "./service";

import { verifyAdmin } from "@/lib/http/adminAuth";
import { readBuildBody } from "@/lib/http/body";
import { enforceApiRateLimit } from "@/lib/http/requestRateLimit";
import { buildJson, httpResponse } from "@/lib/http/response";
import { BuildForbidden, BuildInvalid } from "@/lib/operationErrors";

export interface ActionRouteContext {
  params: Promise<{ id: string }>;
}
interface HandlerPorts {
  readonly authorize: typeof authenticatedOpportunityRequest;
  readonly admin: (request: Request) => Promise<{ uid: string } | null>;
  readonly limit: OpportunityRequestPorts["limit"];
  readonly start: typeof startAction;
  readonly list: typeof listActionJourneys;
  readonly matches: typeof matchActionProjects;
  readonly progress: typeof recordActionProgress;
  readonly starter: typeof readStarter;
  readonly brief: typeof readActionBrief;
  readonly scoreboard: typeof getActionScoreboard;
  readonly review: typeof reviewActionOutcome;
}
export function createOpportunityHandlers(
  overrides: Partial<HandlerPorts> = {},
) {
  const ports: HandlerPorts = {
    authorize: authenticatedOpportunityRequest,
    admin: verifyAdmin,
    limit: enforceApiRateLimit,
    start: startAction,
    list: listActionJourneys,
    matches: matchActionProjects,
    progress: recordActionProgress,
    starter: readStarter,
    brief: readActionBrief,
    scoreboard: getActionScoreboard,
    review: reviewActionOutcome,
    ...overrides,
  };
  return {
    list: (request: Request) =>
      ports.authorize(request, async (owner) =>
        buildJson({ journeys: await ports.list(owner) }),
      ),
    start: (request: Request) =>
      ports.authorize(request, async (owner) =>
        buildJson(
          await ports.start(
            owner,
            await readBuildBody(request, startActionSchema),
          ),
          201,
        ),
      ),
    matches: (request: Request) =>
      ports.authorize(request, async (owner) =>
        buildJson({ matches: await ports.matches(owner) }),
      ),
    progress: (request: Request, context: ActionRouteContext) =>
      ports.authorize(request, async (owner, actor) =>
        buildJson({
          journey: await ports.progress(
            owner,
            (await context.params).id,
            await readBuildBody(request, recordActionSchema),
            actor,
          ),
        }),
      ),
    starter: (request: Request, context: ActionRouteContext) =>
      ports.authorize(request, async (owner) => {
        const artifact = await ports.starter(owner, (await context.params).id);
        return httpResponse(artifact.content, {
          headers: {
            "Content-Type": artifact.mimeType,
            "Content-Disposition": `attachment; filename="${artifact.filename.replace(/[^A-Za-z0-9_.-]/g, "_")}"`,
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
            "Content-Security-Policy": "sandbox",
          },
        });
      }),
    brief: (request: Request, context: ActionRouteContext) =>
      ports.authorize(request, async (owner) =>
        buildJson({
          brief: await ports.brief(owner, (await context.params).id),
        }),
      ),
    scoreboard: async (request: Request) => {
      if (!(await ports.admin(request))) {
        return buildJson({ error: "Administrator access required" }, 403);
      }
      const limit = await ports.limit(request);
      if (!limit.allowed) {
        return limit.response ?? buildJson({ error: "Too many requests" }, 429);
      }
      try {
        return buildJson({ scoreboard: await ports.scoreboard() });
      } catch (error) {
        console.error("[opportunity-actions] scoreboard read failed", {
          error,
        });
        return buildJson({ error: "Scoreboard temporarily unavailable" }, 503);
      }
    },
    review: async (request: Request) => {
      const actor = await ports.admin(request);
      if (!actor) {
        return buildJson({ error: "Administrator access required" }, 403);
      }
      const limit = await ports.limit(request);
      if (!limit.allowed) {
        return limit.response ?? buildJson({ error: "Too many requests" }, 429);
      }
      try {
        return buildJson({
          journey: await ports.review(
            actor.uid,
            await readBuildBody(request, outcomeReviewSchema),
          ),
        });
      } catch (error) {
        if (error instanceof BuildForbidden) {
          return buildJson({ error: "Outcome unavailable" }, 403);
        }
        if (error instanceof BuildInvalid) {
          return buildJson({ error: error.message }, 400);
        }
        return buildJson(
          { error: "Outcome review temporarily unavailable" },
          503,
        );
      }
    },
  };
}
export const opportunityHandlers = createOpportunityHandlers();
