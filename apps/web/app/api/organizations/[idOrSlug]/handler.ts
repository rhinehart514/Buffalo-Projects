import { NextResponse } from "next/server";

import {
  OrganizationCapabilityError,
  type FindOrganizationResult,
} from "@/organizations/capabilities";

const IDENTIFIER_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9:._-]{0,199}$/u;
const CACHE_CONTROL =
  "public, max-age=60, s-maxage=300, stale-while-revalidate=3600";

export interface PublicOrganizationHandlerDependencies {
  // oxlint-disable-next-line anti-slop/no-unknown-parameters -- The injected capability validates raw route input before resolution.
  findOrganization: (input: unknown) => Promise<FindOrganizationResult>;
}

function errorResponse(
  error: string,
  status: number,
  cacheControl = "private, no-store",
): Response {
  return NextResponse.json(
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
      return NextResponse.json(result.projection, {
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
