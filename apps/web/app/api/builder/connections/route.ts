import {
  CONNECTION_NAMES,
  connectionMappingSchema,
  connectionProviderSchema,
} from "@buffalo/schema";
import { z } from "zod";

import { checkCredential } from "@/connections/credential";
import { connectionsRequest } from "@/connections/http";
import { ProviderError } from "@/connections/providerHttp";
import {
  createConnection,
  listConnections,
  MAX_CONNECTIONS,
  readSharedColumns,
} from "@/connections/store";
import { verifyStripe } from "@/connections/stripe";
import { verifyVercel } from "@/connections/vercel";
import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { BuildInvalid } from "@/lib/operationErrors";
import { readImportState } from "@/projectImport/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const connectSchema = z.object({
  provider: connectionProviderSchema,
  secret: z.string().max(400),
  label: z.string().trim().min(1).max(60).optional(),
  teamId: z
    .string()
    .trim()
    .regex(/^[\w-]{3,64}$/)
    .optional(),
  mappings: z.array(connectionMappingSchema).max(40).optional(),
});

/**
 * GET /api/builder/connections: what is connected (never the credential), the
 * projects a connection can be mapped to, and the columns the owner shared.
 */
export function GET(request: Request) {
  return connectionsRequest(request, async (uid) => {
    const [connections, state, shared] = await Promise.all([
      listConnections(uid),
      readImportState(uid),
      readSharedColumns(uid),
    ]);
    return buildJson({
      connections,
      projects: [...(state?.projects ?? []), ...(state?.linked ?? [])].map(
        (project) => ({
          id: project.fullName,
          name: project.name,
          liveUrl: project.liveUrl,
        }),
      ),
      github: state?.login
        ? { login: state.login, source: state.source }
        : null,
      sharedColumns: shared,
    });
  });
}

/** POST /api/builder/connections: check a pasted key or token, keep it sealed. */
export function POST(request: Request) {
  return connectionsRequest(request, async (uid) => {
    const body = await readBuildBody(request, connectSchema);
    const checked = checkCredential(body.provider, body.secret);
    if (!checked.ok) {
      throw new BuildInvalid(checked.why);
    }
    if ((await listConnections(uid)).length >= MAX_CONNECTIONS) {
      throw new BuildInvalid(
        `You can connect up to ${MAX_CONNECTIONS} things. Disconnect one first.`,
      );
    }
    try {
      if (body.provider === "stripe") {
        await verifyStripe(checked.secret);
      } else {
        await verifyVercel(checked.secret, body.teamId);
      }
    } catch (error) {
      if (error instanceof ProviderError) {
        throw new BuildInvalid(
          error.kind === "rejected"
            ? error.message
            : `${CONNECTION_NAMES[body.provider]} ${error.message}. Try again in a minute.`,
        );
      }
      throw error;
    }
    const connection = await createConnection(uid, {
      provider: body.provider,
      label: body.label ?? CONNECTION_NAMES[body.provider],
      secret: checked.secret,
      hint: checked.hint,
      teamId: body.teamId,
      mappings: body.mappings,
    });
    return buildJson({ connection });
  });
}
