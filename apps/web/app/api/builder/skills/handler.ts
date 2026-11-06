import { verifyBuilderSubject } from "@/builders/requestAuth";
import { readJsonBody } from "@/lib/http/body";
import { CACHE_CONTROL } from "@/lib/http/cache";
import { rateLimitResponse } from "@/lib/http/limiterVerdict";
import { enforceApiRateLimit } from "@/lib/http/requestRateLimit";
import { jsonResponse } from "@/lib/http/response";
import type { OwnSkillsView } from "@/projects/skills";
import {
  SkillCommandError,
  skillCommandSchema,
  skillsService,
  type SkillCommand,
} from "@/projects/skills/server";
import { logger } from "@/utils/logger";

const NO_STORE = { "Cache-Control": CACHE_CONTROL.noStore };

export interface SkillsRouteDependencies {
  enforceRateLimit: (
    request: Request,
  ) => Promise<{ allowed: boolean; response?: Response }>;
  authenticate: (request: Request) => Promise<{ uid: string } | null>;
  readOwnSkills: (uid: string) => Promise<OwnSkillsView>;
  applySkillCommand: (
    uid: string,
    command: SkillCommand,
  ) => Promise<OwnSkillsView>;
  reportError: (cause: unknown) => void;
}

const liveDependencies: SkillsRouteDependencies = {
  enforceRateLimit: enforceApiRateLimit,
  // A browser session only: an API key cannot confirm or share skills.
  authenticate: (request) =>
    verifyBuilderSubject(request, { requireBuilder: true }),
  readOwnSkills: skillsService.readOwnSkills,
  applySkillCommand: skillsService.applySkillCommand,
  reportError: (cause) => logger.error("Error in builder skills:", cause),
};

function json(body: OwnSkillsView | { error: string }, status = 200): Response {
  return jsonResponse(body, { status, headers: NO_STORE });
}

async function guard(
  request: Request,
  dependencies: SkillsRouteDependencies,
): Promise<{ uid: string } | Response> {
  const rateLimit = await dependencies.enforceRateLimit(request);
  const rejected = rateLimitResponse(rateLimit);
  if (rejected) {
    return rejected;
  }
  const caller = await dependencies.authenticate(request);
  return caller ?? json({ error: "Unauthorized" }, 401);
}

/**
 * GET /api/builder/skills
 *
 * The caller's own Skills: suggestions found in their work, Shown skills with
 * every supporting line and Vouch, and "Not me" choices they can undo. Only
 * the Builder ever receives this view.
 */
export async function handleReadSkills(
  request: Request,
  dependencies: SkillsRouteDependencies = liveDependencies,
): Promise<Response> {
  const caller = await guard(request, dependencies);
  if (caller instanceof Response) {
    return caller;
  }
  try {
    return json(await dependencies.readOwnSkills(caller.uid));
  } catch (cause) {
    dependencies.reportError(cause);
    return json({ error: "Could not read your skills" }, 500);
  }
}

/**
 * POST /api/builder/skills
 *
 * One command on the caller's own Skills: confirm, unconfirm, dismiss,
 * undismiss or set-audiences. Responds with the updated view.
 */
export async function handleSkillCommand(
  request: Request,
  dependencies: SkillsRouteDependencies = liveDependencies,
): Promise<Response> {
  const caller = await guard(request, dependencies);
  if (caller instanceof Response) {
    return caller;
  }
  const parsed = skillCommandSchema.safeParse(
    await readJsonBody(request).catch(() => null),
  );
  if (!parsed.success) {
    return json({ error: "Skill command is invalid" }, 400);
  }
  try {
    return json(await dependencies.applySkillCommand(caller.uid, parsed.data));
  } catch (cause) {
    if (cause instanceof SkillCommandError) {
      return json({ error: cause.message }, cause.status);
    }
    dependencies.reportError(cause);
    return json({ error: "Could not update your skills" }, 500);
  }
}
