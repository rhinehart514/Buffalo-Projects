import { recordIdSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { recordRoute } from "@/projectRecord/http";
import { adminDb } from "@/services/firebaseAdmin";
import { joinLinkOf, setJoinLink } from "@/teams/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ teamId: string }>;
}

function owned(
  request: Request,
  context: RouteContext,
  run: (uid: string, teamId: string) => Promise<string | null>,
) {
  return recordRoute(
    request,
    async (grant) => {
      const teamId = recordIdSchema.parse((await context.params).teamId);
      return buildJson({ token: await run(grant.principalId, teamId) });
    },
    { personOnly: true },
  );
}

/** GET /api/teams/:id/join-link: the team's join link for its owners, or null when off. */
export function GET(request: Request, context: RouteContext) {
  return owned(request, context, (uid, teamId) =>
    joinLinkOf(adminDb, uid, teamId),
  );
}

/** PUT /api/teams/:id/join-link: an owner turns it on, as a new link that ends any old one. */
export function PUT(request: Request, context: RouteContext) {
  return owned(request, context, (uid, teamId) =>
    setJoinLink(adminDb, uid, teamId, true, new Date()),
  );
}

/** DELETE /api/teams/:id/join-link: an owner turns it off; the address stops working at once. */
export function DELETE(request: Request, context: RouteContext) {
  return owned(request, context, (uid, teamId) =>
    setJoinLink(adminDb, uid, teamId, false, new Date()),
  );
}
