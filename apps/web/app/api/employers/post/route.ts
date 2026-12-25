import { readTextWithinLimit } from "@/lib/http/body";
import { privateNoStoreJson as json } from "@/lib/http/noStoreJson";
import {
  employerPostDependencies,
  postEmployerJob,
} from "@/organizations/employerPost";
import {
  employerPostSchema,
  type EmployerPost,
} from "@/organizations/employerPostContracts";
import { verifyNetworkSubject } from "@/services/http/networkAuth";
import { enforceApiRateLimit } from "@/services/http/requestRateLimit";
import { joinOrganizationTeam } from "@/teams/store";
import { logger } from "@/utils/logger";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * POST /api/employers/post: the job written at /employers, from someone
 * already signed in. Signed out, the email door finishes the same post.
 */
export async function POST(request: Request): Promise<Response> {
  const subject = await verifyNetworkSubject(request);
  if (!subject) {
    return json({ error: "You were signed out. Sign in, then post it." }, 401);
  }
  if (!subject.email || !subject.emailVerified) {
    return json({ error: "Verify your email first, then post it." }, 403);
  }
  const limit = await enforceApiRateLimit(
    request,
    `employer-post:${subject.uid}`,
  );
  if (!limit.allowed) {
    return limit.response;
  }
  const raw = await readTextWithinLimit(request, 24_000);
  let post: EmployerPost;
  try {
    post = employerPostSchema.parse(JSON.parse(raw ?? ""));
  } catch {
    return json({ error: "Something in that job didn’t read right." }, 400);
  }
  try {
    return json(
      await postEmployerJob(
        post,
        { uid: subject.uid, email: subject.email },
        employerPostDependencies((input) => joinOrganizationTeam(input)),
      ),
    );
  } catch (error) {
    logger.error("A job could not be posted", {
      error: error instanceof Error ? error.message : "failed",
    });
    return json({ error: "That didn’t post. Try again in a moment." }, 503);
  }
}
