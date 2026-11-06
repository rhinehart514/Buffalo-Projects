import {
  EMBED_RESOURCE_ID_PATTERN,
  embedConfigurationSchema,
  isEmbedProjectionForConfiguration,
  parsePublicEmbedProjection,
  type EmbedDependencies,
  type EmbedResourceType,
} from "./contracts";
import {
  buildEmbedResponseHeaders,
  isAllowedExactHttpsOrigin,
  normalizeExactHttpsOrigin,
  normalizeExactHttpsOrigins,
} from "./origins";
import { renderEmbedDocument, renderEmbedErrorDocument } from "./render";

function response(
  body: string,
  status: number,
  allowedOrigins: readonly string[],
  cacheControl = "no-store",
): Response {
  return new Response(body, {
    status,
    headers: buildEmbedResponseHeaders(allowedOrigins, { cacheControl }),
  });
}

function unavailable(
  status: 403 | 404 | 410 | 500 | 503,
  allowedOrigins: readonly string[] = [],
): Response {
  return response(renderEmbedErrorDocument(), status, allowedOrigins);
}

function requestOrigin(request: Request): {
  valid: boolean;
  origin: string | null;
} {
  const header = request.headers.get("origin");
  if (header === null) {
    return { valid: true, origin: null };
  }
  const origin = normalizeExactHttpsOrigin(header);
  return { valid: origin !== null, origin };
}

export interface CreateEmbedResponseInput {
  request: Request;
  resourceType: EmbedResourceType;
  resourceId: string;
  dependencies: EmbedDependencies;
}

/**
 * Framework-independent GET handler.  Route files only bind path params and
 * dependencies, making origin and projection behavior straightforward to
 * exercise without a Next server or Firebase.
 */
export async function createEmbedResponse({
  request,
  resourceType,
  resourceId,
  dependencies,
}: CreateEmbedResponseInput): Promise<Response> {
  if (request.method !== "GET" || !EMBED_RESOURCE_ID_PATTERN.test(resourceId)) {
    return unavailable(404);
  }

  let rawConfiguration: unknown;
  try {
    rawConfiguration = await dependencies.configurations.findByResource(
      resourceType,
      resourceId,
    );
  } catch (error) {
    console.warn("[embed] configuration unavailable", error);
    return unavailable(503);
  }

  if (rawConfiguration === null) {
    return unavailable(404);
  }

  const parsedConfiguration =
    embedConfigurationSchema.safeParse(rawConfiguration);
  if (!parsedConfiguration.success) {
    return unavailable(503);
  }
  const configuration = parsedConfiguration.data;
  const allowedOrigins = normalizeExactHttpsOrigins(
    configuration.allowedOrigins,
  );
  if (
    !allowedOrigins ||
    configuration.resourceType !== resourceType ||
    configuration.resourceId !== resourceId
  ) {
    return unavailable(404);
  }

  const now = (dependencies.now ?? (() => new Date()))();
  if (
    configuration.revokedAt &&
    Date.parse(configuration.revokedAt) <= now.getTime()
  ) {
    return unavailable(410, allowedOrigins);
  }

  const origin = requestOrigin(request);
  if (
    !origin.valid ||
    (origin.origin !== null &&
      !isAllowedExactHttpsOrigin(origin.origin, allowedOrigins))
  ) {
    return unavailable(403, allowedOrigins);
  }

  let rawProjection: unknown;
  try {
    rawProjection = await dependencies.projections.getPublicProjection({
      configuration: {
        ...configuration,
        allowedOrigins,
      },
      requestOrigin: origin.origin,
    });
  } catch (error) {
    console.warn("[embed] projection unavailable", error);
    return unavailable(503, allowedOrigins);
  }

  const projection = parsePublicEmbedProjection(rawProjection);
  if (
    !projection ||
    !isEmbedProjectionForConfiguration(projection, configuration)
  ) {
    return unavailable(503, allowedOrigins);
  }

  return response(
    renderEmbedDocument(projection, {
      ...configuration,
      allowedOrigins,
    }),
    200,
    allowedOrigins,
    // Origin removal and revocation must apply on the next request.
    "no-store",
  );
}
