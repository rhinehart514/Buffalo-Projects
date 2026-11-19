import { logger } from "@/utils/logger";
import {
  verifyWaitlistLeaveToken,
  waitlistLeavePath,
} from "@/waitlist/emailsLeave";
import type { LeaveByLinkOutcome } from "@/waitlist/store";

export interface RouteParams {
  params: Promise<{ token: string }>;
}

export interface WaitlistLeaveDependencies {
  readonly isTrustedOrigin: (request: Request) => boolean;
  /** A response when the caller is over budget, else null. */
  readonly limit: (request: Request) => Promise<Response | null>;
  readonly leave: (entryId: string) => Promise<LeaveByLinkOutcome>;
  /** Where to send the person back to, as a full origin. */
  readonly site: (request: Request) => string;
}

/**
 * POST /api/waitlist/leave/:token: the one press on the leave page. No sign-in;
 * the signed token is the whole authority. Every outcome goes back to the
 * page, which reads the entry again and says what is true now (off the list,
 * or already in). Email scanners only open links, so nothing here runs on GET.
 */
export async function handleWaitlistLeave(
  request: Request,
  { params }: RouteParams,
  dependencies: WaitlistLeaveDependencies,
): Promise<Response> {
  const { token } = await params;
  const back = (query = "") =>
    new Response(null, {
      status: 303,
      headers: {
        Location: `${dependencies.site(request)}${waitlistLeavePath(token)}${query}`,
        "Cache-Control": "no-store",
      },
    });
  if (!dependencies.isTrustedOrigin(request)) {
    return new Response(null, { status: 403 });
  }
  const limited = await dependencies.limit(request);
  if (limited) {
    return limited;
  }
  const entryId = verifyWaitlistLeaveToken(token);
  if (!entryId) {
    return back();
  }
  try {
    await dependencies.leave(entryId);
    return back();
  } catch (error) {
    logger.error("[waitlist] leaving from a link failed", {
      error: error instanceof Error ? error.message : "unknown",
    });
    return back("?failed=1");
  }
}
