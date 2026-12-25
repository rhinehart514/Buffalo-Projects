import {
  type Answer,
  type connectionsAnswerSchema,
  keyConnectorSchema,
  recordIdSchema,
  sourceConnectSchema,
} from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { publicPageUrl } from "@/lib/publicPages";
import {
  connectKeySource,
  connectLink,
  projectConnections,
} from "@/projectRecord/connectors/connect";
import { signInOffers } from "@/projectRecord/connectors/index";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

/**
 * GET /api/projects/:id/connections: the sources we read ourselves, their
 * state and the last four characters of each key, plus the link a person
 * opens to connect one themselves. Never a key.
 */
export function GET(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const projectId = recordIdSchema.parse((await context.params).projectId);
    const { connections } = await projectConnections(adminDb, grant, projectId);
    const origin = publicPageUrl("/");
    const answer = {
      connections,
      connectLinks: Object.fromEntries(
        [
          ...keyConnectorSchema.options,
          ...signInOffers().map((def) => def.connector),
        ].map((connector) => [
          connector,
          connectLink(origin, projectId, connector),
        ]),
      ),
    };
    return buildJson(answer satisfies Answer<typeof connectionsAnswerSchema>);
  });
}

/**
 * POST /api/projects/:id/connections { connector, key, site? }: check a
 * read-only key, store it sealed, and read the source once. Needs an owner,
 * or an agent key with the sources scope. The key is never returned.
 */
export function POST(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const projectId = recordIdSchema.parse((await context.params).projectId);
    const input = await readRecordBody(request, sourceConnectSchema);
    const { source, connection } = await connectKeySource(
      adminDb,
      grant,
      projectId,
      input,
      new Date(),
    );
    return buildJson({ source, connection }, 201);
  });
}
