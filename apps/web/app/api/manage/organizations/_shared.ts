import { organizationLinkSchema } from "@buffalo/schema";
import { revalidatePath, revalidateTag } from "next/cache";
import type { NextResponse } from "next/server";
import { ZodError, z } from "zod";

import { verifyNetworkSubject, type NetworkSubject } from "@/lib/networkAuth";
import { privateNoStoreJson as privateJson } from "@/lib/noStoreJson";
import { invalidatePublicReadModel } from "@/lib/publicReadCache";
import {
  createOrganizationCapabilities,
  OrganizationCapabilityError,
} from "@/organizations/capabilities";
import {
  type OrganizationRecordV1,
  type OrganizationUpdateInputV1,
} from "@/organizations/contracts";
import {
  authorizeOrganizationOperation,
  type OrganizationActor,
  type OrganizationOperation,
} from "@/organizations/policy";
import {
  createOrganizationRepository,
  OrganizationRepositoryError,
  type OrganizationRepository,
} from "@/organizations/repository";
import { requireVerified, OrganizationTeamError } from "@/organizations/team";

const httpUrlSchema = z
  .string()
  .trim()
  .url()
  .refine((value) => /^https?:\/\//iu.test(value), "URL must use HTTP or HTTPS")
  .refine((value) => {
    try {
      const parsed = new URL(value);
      return !parsed.username && !parsed.password;
    } catch {
      return false;
    }
  }, "URL credentials are not allowed");

const organizationAuthoredFieldSchemas = {
  displayName: z.string().trim().min(1).max(240).optional(),
  aliases: z.array(z.string().trim().min(1).max(240)).max(100).optional(),
  canonicalWebsite: httpUrlSchema.nullable().optional(),
  authoredDescription: z.string().trim().max(4_000).nullable().optional(),
  authoredLinks: z.array(organizationLinkSchema).max(50).optional(),
} as const;

/** Every field that may be written is explicit and owner-authored. */
export const organizationUpdateCommandSchema = z
  .object({
    schemaVersion: z.literal(1),
    expectedRevision: z.number().int().nonnegative(),
    reason: z.string().trim().min(1).max(500),
    requestId: z.string().trim().min(1).max(200).optional(),
    ...organizationAuthoredFieldSchemas,
  })
  .strict()
  .superRefine((command, context) => {
    const authoredKeys = Object.keys(organizationAuthoredFieldSchemas);
    if (
      !authoredKeys.some(
        (key) => command[key as keyof typeof command] !== undefined,
      )
    ) {
      context.addIssue({
        code: "custom",
        path: [],
        message: "At least one authored Organization field is required",
      });
    }
  });

export const organizationActionCommandSchema = z
  .object({
    schemaVersion: z.literal(1),
    expectedRevision: z.number().int().nonnegative(),
  })
  .strict();

export const organizationLifecycleCommandSchema = z
  .object({
    schemaVersion: z.literal(1),
    expectedRevision: z.number().int().nonnegative(),
    reason: z.string().trim().min(1).max(500),
    requestId: z.string().trim().min(1).max(200).optional(),
  })
  .strict();

export type OrganizationUpdateCommand = z.infer<
  typeof organizationUpdateCommandSchema
>;

export interface AuthorizedOrganization {
  readonly record: OrganizationRecordV1;
  readonly role: "owner" | "steward" | "viewer";
  readonly operation: OrganizationOperation;
}

export function organizationRepository(): OrganizationRepository {
  return createOrganizationRepository();
}

export function organizationActor(subject: NetworkSubject): OrganizationActor {
  return {
    subjectId: subject.uid,
    kind: "person",
  };
}

export async function authenticateOrganizationSubject(
  request: Request,
): Promise<NetworkSubject | null> {
  return verifyNetworkSubject(request);
}

/** Share the team mutation email gate without changing private read access. */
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

function normalizedIdentifier(identifier: string): string | null {
  try {
    const value = decodeURIComponent(identifier).trim();
    return value && value.length <= 240 && !value.includes("/") ? value : null;
  } catch {
    return null;
  }
}

export async function resolveOrganizationRecord(
  identifier: string,
  repository: OrganizationRepository,
): Promise<OrganizationRecordV1 | null> {
  const normalized = normalizedIdentifier(identifier);
  if (!normalized) {
    return null;
  }
  return (
    (await repository.get(normalized)) ??
    (await repository.getBySlug(normalized))
  );
}

/**
 * Resolve and authorize in one helper. A caller without a matching grant gets
 * `null`, the same result as a missing Organization, so management routes do
 * not become an Organization id oracle.
 */
export async function authorizedOrganization(
  identifier: string,
  subject: NetworkSubject,
  operation: OrganizationOperation,
  repository: OrganizationRepository,
): Promise<AuthorizedOrganization | null> {
  const record = await resolveOrganizationRecord(identifier, repository);
  if (!record) {
    return null;
  }
  const grants = await repository.listGrants(record.id);
  const decision = authorizeOrganizationOperation({
    actor: organizationActor(subject),
    organizationId: record.id,
    grants,
    operation,
  });
  if (!decision.allowed || !decision.grant) {
    return null;
  }
  return {
    record,
    role: decision.grant.role,
    operation,
  };
}

export function unauthorizedResponse(): NextResponse {
  return privateJson({ error: "Authentication required" }, 401);
}

export function unavailableResponse(): NextResponse {
  return privateJson({ error: "Organization is unavailable" }, 404);
}

export async function readJsonObject(
  request: Request,
): Promise<Record<string, unknown>> {
  let value: unknown;
  try {
    value = await request.json();
  } catch {
    throw new ZodError([
      {
        code: "custom",
        path: [],
        message: "Request body must be valid JSON",
      },
    ]);
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new ZodError([
      {
        code: "custom",
        path: [],
        message: "Request body must be a JSON object",
      },
    ]);
  }
  return value as Record<string, unknown>;
}

export function authoredFields(
  command: OrganizationUpdateCommand,
): OrganizationUpdateInputV1 {
  return {
    ...(command.displayName === undefined
      ? {}
      : { displayName: command.displayName }),
    ...(command.aliases === undefined ? {} : { aliases: command.aliases }),
    ...(command.canonicalWebsite === undefined
      ? {}
      : { canonicalWebsite: command.canonicalWebsite }),
    ...(command.authoredDescription === undefined
      ? {}
      : { authoredDescription: command.authoredDescription }),
    ...(command.authoredLinks === undefined
      ? {}
      : { authoredLinks: command.authoredLinks }),
  };
}

export function permissionsForOrganizationRole(
  role: "owner" | "steward" | "viewer",
): readonly OrganizationOperation[] {
  if (role === "viewer") {
    return ["read"];
  }
  return role === "owner"
    ? [
        "read",
        "edit-authored-fields",
        "connect-source",
        "publish",
        "manage-grants",
        "withdraw",
        "export",
      ]
    : ["read", "edit-authored-fields", "connect-source", "publish"];
}

/** Invalidate only after a repository operation has committed successfully. */
export function invalidateOrganizationProjection(
  organization: OrganizationRecordV1,
): void {
  try {
    invalidatePublicReadModel("organizations");
    revalidateTag(`organization:${organization.id}`);
    revalidatePath("/organizations");
    revalidatePath(`/organizations/${organization.slug}`);
    revalidatePath(`/api/organizations/${organization.slug}`);
    revalidatePath(`/api/organizations/${organization.id}`);
    revalidatePath(`/embed/organizations/${organization.id}`);
  } catch {
    // Unit tests and dynamic handlers may not have a Next cache context.
  }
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
