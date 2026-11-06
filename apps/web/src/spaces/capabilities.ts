import "server-only";

import { createHash } from "node:crypto";

import type { Transaction } from "firebase-admin/firestore";


import {
  type SpaceAuthor,
  type SpaceCreateContext,
  type SpaceGrantV1,
  type SpaceMutationContext,
  type SpaceRecordV1,
  type SpaceRequestDecisionContext,
  type SpaceUseRequestV1,
} from "./contracts";
import {
  assessSpaceUseRequest,
  authorizeSpaceOperation,
  transitionSpaceLifecycle,
  transitionSpaceUseRequest,
  type SpaceAuthorizationResult,
} from "./policy";
import {
  getPublicSpaceBySlug,
  getPublicSpaceByPlaceId,
  getPublicSpaceProjectionBySlug,
  getSpaceRecordById,
  type PublicSpace,
} from "./publicIndex";
import {
  createSpaceRepository,
  type SpacePatch,
  type SpaceRepository,
  SpaceRepositoryError,
} from "./repository";

export interface FindSpaceInput {
  readonly idOrSlug: string;
}

export interface FindSpaceResult {
  readonly found: boolean;
  readonly space: PublicSpace | null;
}

/** Public compatibility read used by existing pages and adapters. */
export function findPublicSpace(idOrSlug: string): PublicSpace | null {
  const value = idOrSlug.trim();
  if (!value) {
    return null;
  }
  return getPublicSpaceBySlug(value) ?? null;
}

/** Resolve a public Space through its stable slug or id without mutations. */
// oxlint-disable-next-line anti-slop/no-unknown-parameters -- This public capability validates adapter input before resolving a Space.
export function findPublishedSpace(input: unknown): FindSpaceResult {
  if (
    typeof input !== "object" ||
    input === null ||
    typeof (input as Record<string, unknown>)["idOrSlug"] !== "string"
  ) {
    return { found: false, space: null };
  }
  const idOrSlug = (input as FindSpaceInput).idOrSlug.trim();
  if (!idOrSlug) {
    return { found: false, space: null };
  }
  const space = findPublicSpace(idOrSlug);
  return { found: space !== null, space };
}

/** Modern operator projection, intentionally excluding draft records. */
export function findOperatorSpaceProjection(slug: string) {
  return getPublicSpaceProjectionBySlug(slug);
}

export interface SpaceCapabilityContext {
  readonly subjectId: string;
  readonly grants: readonly SpaceGrantV1[];
  readonly actor: SpaceAuthor;
  readonly now?: string;
}

export interface SpaceCapabilityOptions {
  readonly repository?: SpaceRepository;
}

export interface CohortSpaceUseCommand {
  readonly sourceRef: string;
  readonly cohortId: string;
  readonly spaceId: string;
  readonly requestedWindow: {
    readonly startsAt: string;
    readonly endsAt: string;
  };
  readonly approximateGroupSize: number;
  readonly requiredAccessOrEquipment: readonly string[];
  readonly purposeSummary: string;
  readonly contact: { readonly name: string; readonly address: string };
  readonly expiresAt: string | null;
}

export interface CohortSpaceUseOptions extends SpaceCapabilityOptions {
  /** The Cohort module must prove this subject can act for this exact Cohort. */
  readonly authorizeCohortRequester: (
    cohortId: string,
    subjectId: string,
    transaction?: Transaction,
  ) => Promise<boolean>;
  readonly invited?: boolean;
}

export class SpaceCapabilityError extends Error {
  readonly code:
    | "unauthorized"
    | "not-found"
    | "invalid-command"
    | "policy"
    | "conflict";
  readonly authorization?: SpaceAuthorizationResult;

  constructor(
    code: SpaceCapabilityError["code"],
    message: string,
    authorization?: SpaceAuthorizationResult,
  ) {
    super(message);
    this.name = "SpaceCapabilityError";
    this.code = code;
    this.authorization = authorization;
  }
}

function repositoryFor(options: SpaceCapabilityOptions): SpaceRepository {
  return options.repository ?? createSpaceRepository();
}

function requireAuthorization(
  record: SpaceRecordV1,
  context: SpaceCapabilityContext,
  operation: Parameters<typeof authorizeSpaceOperation>[0]["operation"],
): SpaceAuthorizationResult {
  const authorization = authorizeSpaceOperation({
    record,
    grants: context.grants,
    subjectId: context.subjectId,
    operation,
    now: context.now,
  });
  if (!authorization.allowed) {
    throw new SpaceCapabilityError(
      "unauthorized",
      "The subject does not have the required Space authority",
      authorization,
    );
  }
  return authorization;
}

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- Repository failures are normalized at the capability boundary.
function mapRepositoryError(error: unknown): never {
  if (error instanceof SpaceRepositoryError) {
    if (error.code === "revision-conflict") {
      throw new SpaceCapabilityError("conflict", error.message);
    }
    if (error.code === "not-found") {
      throw new SpaceCapabilityError("not-found", error.message);
    }
  }
  throw error;
}

export async function readSpace(
  spaceId: string,
  context: SpaceCapabilityContext,
  options: SpaceCapabilityOptions = {},
): Promise<SpaceRecordV1> {
  const repository = repositoryFor(options);
  const record = await repository.get(spaceId);
  if (!record) {
    throw new SpaceCapabilityError("not-found", "Space was not found");
  }
  requireAuthorization(record, context, "read");
  return record;
}

export async function createSpace(
  record: SpaceRecordV1,
  context: SpaceCreateContext,
  options: SpaceCapabilityOptions = {},
): Promise<SpaceRecordV1> {
  if (
    context.actor.kind !== "organization" &&
    context.actor.kind !== "operator"
  ) {
    throw new SpaceCapabilityError(
      "unauthorized",
      "Only an operator or Organization may create a Space record",
    );
  }
  try {
    return await repositoryFor(options).create(record, context);
  } catch (error) {
    return mapRepositoryError(error);
  }
}

export async function updateSpace(
  spaceId: string,
  patch: SpacePatch,
  context: SpaceMutationContext & SpaceCapabilityContext,
  options: SpaceCapabilityOptions = {},
): Promise<SpaceRecordV1> {
  const repository = repositoryFor(options);
  const record = await repository.get(spaceId);
  if (!record) {
    throw new SpaceCapabilityError("not-found", "Space was not found");
  }
  requireAuthorization(record, context, "edit");
  try {
    return await repository.update(spaceId, patch, context);
  } catch (error) {
    return mapRepositoryError(error);
  }
}

export async function publishSpace(
  spaceId: string,
  context: SpaceMutationContext & SpaceCapabilityContext,
  options: SpaceCapabilityOptions & {
    readonly placeExists?: boolean;
  } = {},
): Promise<SpaceRecordV1> {
  const repository = repositoryFor(options);
  const record = await repository.get(spaceId);
  if (!record) {
    throw new SpaceCapabilityError("not-found", "Space was not found");
  }
  requireAuthorization(record, context, "publish");
  try {
    const next = transitionSpaceLifecycle(record, "active", {
      placeExists: options.placeExists,
      grants: context.grants,
      now: context.now,
    });
    return await repository.update(
      spaceId,
      { lifecycle: next.lifecycle },
      context,
    );
  } catch (error) {
    return mapRepositoryError(error);
  }
}

export async function withdrawSpace(
  spaceId: string,
  context: SpaceMutationContext & SpaceCapabilityContext,
  options: SpaceCapabilityOptions = {},
): Promise<SpaceRecordV1> {
  const repository = repositoryFor(options);
  const record = await repository.get(spaceId);
  if (!record) {
    throw new SpaceCapabilityError("not-found", "Space was not found");
  }
  requireAuthorization(record, context, "withdraw");
  try {
    return await repository.update(spaceId, { lifecycle: "closed" }, context);
  } catch (error) {
    return mapRepositoryError(error);
  }
}

export async function requestSpaceUse(
  request: SpaceUseRequestV1,
  context: SpaceCapabilityContext,
  options: SpaceCapabilityOptions & { readonly invited?: boolean } = {},
): Promise<SpaceUseRequestV1> {
  if (request.requesterId !== context.subjectId) {
    throw new SpaceCapabilityError(
      "unauthorized",
      "A Space request must be submitted for the authenticated subject",
    );
  }
  const repository = repositoryFor(options);
  const record = await repository.get(request.spaceId);
  if (!record) {
    throw new SpaceCapabilityError("not-found", "Space was not found");
  }
  const assessment = assessSpaceUseRequest(record, request, {
    now: context.now,
    invited: options.invited,
  });
  if (!assessment.allowed) {
    throw new SpaceCapabilityError(
      "policy",
      `Space request is not allowed: ${assessment.missing.join(", ")}`,
    );
  }
  try {
    return await repository.saveRequest(request);
  } catch (error) {
    return mapRepositoryError(error);
  }
}

/**
 * Add a Cohort-origin request to the Space-owned queue. The stable sourceRef
 * makes retries idempotent; the Space request remains the only decision record.
 */
export async function requestSpaceUseFromCohort(
  command: CohortSpaceUseCommand,
  context: Pick<SpaceCapabilityContext, "subjectId" | "actor" | "now">,
  options: CohortSpaceUseOptions,
): Promise<SpaceUseRequestV1> {
  if (
    !command.sourceRef.trim() ||
    !(await options.authorizeCohortRequester(
      command.cohortId,
      context.subjectId,
    ))
  ) {
    throw new SpaceCapabilityError(
      "unauthorized",
      "The subject cannot request Space use for this Cohort",
    );
  }
  const repository = repositoryFor(options);
  const record = await repository.get(command.spaceId);
  if (!record) {
    throw new SpaceCapabilityError("not-found", "Space was not found");
  }
  const createdAt = context.now ?? new Date().toISOString();
  const request: SpaceUseRequestV1 = {
    schemaVersion: 1,
    id: `cohort-${createHash("sha256").update(`${command.cohortId}\0${command.sourceRef}`).digest("hex").slice(0, 32)}`,
    spaceId: record.id,
    requesterId: command.cohortId,
    requesterKind: "cohort",
    requestedStartsAt: command.requestedWindow.startsAt,
    requestedEndsAt: command.requestedWindow.endsAt,
    approximateGroupSize: command.approximateGroupSize,
    purposeSummary: command.purposeSummary,
    accessNeeds: command.requiredAccessOrEquipment.length
      ? command.requiredAccessOrEquipment.join("\n")
      : null,
    equipmentNeeds: null,
    contact: `${command.contact.name.trim()} <${command.contact.address.trim()}>`,
    status: "requested",
    createdAt,
    updatedAt: createdAt,
    expiresAt: command.expiresAt,
    operatorResponse: null,
    conditions: null,
  };
  const assessment = assessSpaceUseRequest(record, request, {
    now: context.now,
    invited: options.invited,
  });
  if (!assessment.allowed) {
    throw new SpaceCapabilityError(
      "policy",
      `Space request is not allowed: ${assessment.missing.join(", ")}`,
    );
  }
  try {
    return await repository.createRequest(request, async (transaction) => {
      if (
        !(await options.authorizeCohortRequester(
          command.cohortId,
          context.subjectId,
          transaction,
        ))
      ) {
        throw new SpaceCapabilityError(
          "unauthorized",
          "The subject cannot request Space use for this Cohort",
        );
      }
    });
  } catch (error) {
    return mapRepositoryError(error);
  }
}

/** Reload a Cohort's requests from the Space-owned queue without a duplicate decision record. */
export async function listSpaceUseRequestsForCohort(
  cohortId: string,
  context: Pick<SpaceCapabilityContext, "subjectId">,
  options: CohortSpaceUseOptions,
): Promise<readonly SpaceUseRequestV1[]> {
  if (
    !cohortId.trim() ||
    !(await options.authorizeCohortRequester(cohortId, context.subjectId))
  ) {
    throw new SpaceCapabilityError(
      "unauthorized",
      "The subject cannot read Space requests for this Cohort",
    );
  }
  return repositoryFor(options).listRequestsForRequester("cohort", cohortId);
}

/** Cancel an undecided Cohort request without granting access to operator decisions. */
export async function withdrawSpaceUseRequestForCohort(
  spaceId: string,
  requestId: string,
  cohortId: string,
  expectedUpdatedAt: string,
  context: Pick<SpaceCapabilityContext, "subjectId" | "now">,
  options: CohortSpaceUseOptions,
): Promise<SpaceUseRequestV1> {
  if (
    !cohortId.trim() ||
    !(await options.authorizeCohortRequester(cohortId, context.subjectId))
  ) {
    throw new SpaceCapabilityError(
      "unauthorized",
      "The subject cannot withdraw Space requests for this Cohort",
    );
  }
  try {
    return await repositoryFor(options).decideRequest(
      spaceId,
      requestId,
      expectedUpdatedAt,
      (request) => {
        if (
          request.requesterKind !== "cohort" ||
          request.requesterId !== cohortId
        ) {
          throw new SpaceCapabilityError(
            "unauthorized",
            "The request does not belong to this Cohort",
          );
        }
        if (request.status !== "requested") {
          throw new SpaceCapabilityError(
            "policy",
            "Only an undecided Space request can be withdrawn by its Cohort",
          );
        }
        return {
          ...transitionSpaceUseRequest(request, "cancelled", {
            now: context.now,
          }),
          updatedAt: context.now ?? new Date().toISOString(),
        };
      },
      async (transaction) => {
        if (
          !(await options.authorizeCohortRequester(
            cohortId,
            context.subjectId,
            transaction,
          ))
        ) {
          throw new SpaceCapabilityError(
            "unauthorized",
            "The subject cannot withdraw Space requests for this Cohort",
          );
        }
      },
    );
  } catch (error) {
    return mapRepositoryError(error);
  }
}

export async function decideSpaceUseRequest(
  spaceId: string,
  requestId: string,
  status: SpaceUseRequestV1["status"],
  context: SpaceRequestDecisionContext & SpaceCapabilityContext,
  options: SpaceCapabilityOptions = {},
): Promise<SpaceUseRequestV1> {
  const repository = repositoryFor(options);
  const record = await repository.get(spaceId);
  if (!record) {
    throw new SpaceCapabilityError("not-found", "Space was not found");
  }
  requireAuthorization(record, context, "manage-requests");
  if (context.expectedRequestUpdatedAt === undefined) {
    throw new SpaceCapabilityError(
      "invalid-command",
      "A request decision requires its last observed updatedAt",
    );
  }
  try {
    return await repository.decideRequest(
      spaceId,
      requestId,
      context.expectedRequestUpdatedAt,
      (request) => {
        const next = transitionSpaceUseRequest(request, status, {
          now: context.now,
        });
        return {
          ...next,
          operatorResponse: context.response ?? next.operatorResponse,
          conditions: context.conditions ?? next.conditions,
          updatedAt: context.now ?? new Date().toISOString(),
        };
      },
    );
  } catch (error) {
    return mapRepositoryError(error);
  }
}

export async function listReadableSpaceRequests(
  spaceId: string,
  context: SpaceCapabilityContext,
  options: SpaceCapabilityOptions = {},
): Promise<readonly SpaceUseRequestV1[]> {
  const repository = repositoryFor(options);
  const record = await repository.get(spaceId);
  if (!record) {
    throw new SpaceCapabilityError("not-found", "Space was not found");
  }
  requireAuthorization(record, context, "manage-requests");
  return repository.listRequests(spaceId);
}

/** Public compatibility helper for Events linked to an exact canonical Place. */
export function findSpaceAtPlace(placeId: string): PublicSpace | null {
  return getPublicSpaceByPlaceId(placeId);
}

/** Read a migration seed without exposing it as a published active Space. */
export function findSpaceRecord(spaceId: string): SpaceRecordV1 | null {
  return getSpaceRecordById(spaceId);
}
