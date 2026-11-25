import { CACHE_CONTROL as HTTP_CACHE_CONTROL } from "@/lib/http/cache";
import { jsonResponse } from "@/lib/http/response";
import {
  OrganizationCapabilityError,
  type FindOrganizationResult,
} from "@/organizations/capabilities";
import {
  organizationCreditJson,
  organizationPublicJsonSchema,
} from "@/organizations/publicJson";
import { listOrganizationCredits } from "@/projectEngagements/service";

const IDENTIFIER_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9:._-]{0,199}$/u;
// Credit consent and public source visibility must be checked for every read.
const CACHE_CONTROL = "no-store";

export interface PublicOrganizationHandlerDependencies {
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- The injected capability validates raw route input before resolution.
  findOrganization: (input: unknown) => Promise<FindOrganizationResult>;
  readCredits?: typeof listOrganizationCredits;
}

function errorResponse(
  error: string,
  status: number,
  cacheControl = HTTP_CACHE_CONTROL.privateNoStore,
): Response {
  return jsonResponse(
    { error },
    {
      status,
      headers: {
        "Cache-Control": cacheControl,
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}

/**
 * Public Organization reads deliberately expose the compiled projection, not
 * the aggregate, grants, source credentials, or repository representation.
 */
export function createPublicOrganizationHandler({
  findOrganization,
  readCredits = listOrganizationCredits,
}: PublicOrganizationHandlerDependencies) {
  return async function getPublicOrganization(
    idOrSlug: string,
  ): Promise<Response> {
    let identifier: string;
    try {
      identifier = decodeURIComponent(idOrSlug).trim();
    } catch {
      return errorResponse("Invalid Organization identity", 400);
    }
    if (!IDENTIFIER_PATTERN.test(identifier)) {
      return errorResponse("Invalid Organization identity", 400);
    }

    try {
      const result = await findOrganization({ idOrSlug: identifier });
      if (!result.found || !result.projection) {
        return errorResponse("Organization not found", 404);
      }
      const organizationCredits = await readCredits(
        result.projection.organization.id,
      );
      const body = organizationPublicJsonSchema.parse({
        ...result.projection,
        organizationCredits: organizationCredits.map(organizationCreditJson),
      });
      return jsonResponse(body, {
        headers: {
          "Cache-Control": CACHE_CONTROL,
          "X-Content-Type-Options": "nosniff",
        },
      });
    } catch (error) {
      if (error instanceof OrganizationCapabilityError) {
        if (error.code === "invalid_input") {
          return errorResponse("Invalid Organization identity", 400);
        }
        if (error.code === "not_found" || error.code === "not_public") {
          return errorResponse("Organization not found", 404);
        }
      }
      return errorResponse("Organization could not be read", 503);
    }
  };
}
