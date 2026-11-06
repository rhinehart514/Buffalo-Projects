import type { NextResponse } from "next/server";
import { ZodError } from "zod";

import { type NetworkSubject } from "@/lib/http/networkAuth";
import { privateNoStoreJson as privateJson } from "@/lib/http/noStoreJson";
import {
  createOrganizationCapabilities,
  OrganizationCapabilityError,
} from "@/organizations/capabilities";
import {
  requireVerified,
  OrganizationTeamError,
} from "@/organizations/managementErrors";
import {
  createOrganizationRepository,
  OrganizationRepositoryError,
  type OrganizationRepository,
} from "@/organizations/repository";

export function organizationRepository(): OrganizationRepository {
  return createOrganizationRepository();
}

export function organizationVerifiedEmailResponse(
  subject: NetworkSubject,
): Response | null {
  try {
    requireVerified(subject);
    return null;
  } catch (error) {
    if (error instanceof OrganizationTeamError) {
      return privateJson({ error: error.message }, error.status);
    }
    throw error;
  }
}

export function unauthorizedResponse(): NextResponse {
  return privateJson({ error: "Authentication required" }, 401);
}

export function unavailableResponse(): NextResponse {
  return privateJson({ error: "Organization is unavailable" }, 404);
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- Route failures are normalized into a safe response at this boundary.
export function mapOrganizationError(error: unknown): NextResponse {
  if (error instanceof ZodError) {
    return privateJson(
      {
        error: "Organization command is invalid",
        issues: error.issues,
      },
      400,
    );
  }
  if (error instanceof OrganizationCapabilityError) {
    if (error.code === "not_found" || error.code === "unauthorized") {
      return unavailableResponse();
    }
    if (error.code === "revision_conflict") {
      return privateJson(
        { error: "Organization changed; reload before retrying" },
        409,
      );
    }
    if (error.code === "invalid_input") {
      return privateJson({ error: "Organization command is invalid" }, 400);
    }
    if (error.code === "not_public") {
      return privateJson({ error: "Organization is not publishable" }, 422);
    }
  }
  if (error instanceof OrganizationRepositoryError) {
    if (error.code === "not_found") {
      return unavailableResponse();
    }
    if (error.code === "revision_conflict") {
      return privateJson(
        { error: "Organization changed; reload before retrying" },
        409,
      );
    }
  }
  return privateJson({ error: "Organization operation failed" }, 500);
}

export function capabilitiesForOrganization(
  repository: OrganizationRepository,
) {
  return createOrganizationCapabilities(repository);
}
