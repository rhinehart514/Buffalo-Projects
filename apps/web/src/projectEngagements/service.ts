import "server-only";

import { createHash } from "node:crypto";

import type { ProjectReference } from "@buffalo/schema";
import type {
  DocumentData,
  DocumentSnapshot,
  Firestore,
  Transaction,
} from "firebase-admin/firestore";
import { z } from "zod";

import {
  engagementRoleLabels,
  engagementSchema,
  type BuilderEngagementCommand,
  type EngagementBrief,
  type EngagementRole,
  type OrganizationEngagementCommand,
  type ProjectEngagement,
  type PublicEngagementCredit,
} from "./contracts";
import {
  EngagementRuleBroken,
  applyEngagementCommand,
  creditedAt,
  isPubliclyCredited,
  proposeEngagement,
  type EngagementActor,
  type ProposalFacts,
} from "./core";

import { requireProjectAccess } from "@/building/store";
import {
  builderPrivacySchema,
  resolveBuilderPrivacy,
} from "@/domain/builderPrivacy";
import { isBuilderAccountDisabled } from "@/domain/builderStatus";
import { publicProfilesOpen } from "@/domain/publicProfiles";
import type { NetworkSubject } from "@/lib/http/networkAuth";
import {
  BuildConflict,
  BuildForbidden,
  BuildInvalid,
} from "@/lib/operationErrors";
import type { OrganizationRecordV1 } from "@/organizations/contracts";
import { offeringSchema } from "@/organizations/offeringContracts";
import {
  authorizeOrganizationOperation,
  isPublicOrganization,
  type OrganizationOperation,
} from "@/organizations/policy";
import { organizationFromSnapshot, parseGrantSnapshot } from "@/organizations/repository";
import { ORGANIZATIONS_COLLECTION } from "@/organizations/storagePaths";
import { OrganizationTeamError } from "@/organizations/managementErrors";
import {
  resolveProjectReference,
  isProjectVisibleOnBuilderPage,
  projectDocument,
} from "@/projects/repository";
import { adminDb } from "@/services/firebaseAdmin";

export const ENGAGEMENTS_COLLECTION = "projectEngagements";
const LIST_LIMIT = 200;

/** One record per Organization, Project, role and answered brief. */
export function engagementId(input: {
  organizationId: string;
  ownerId: string;
  projectId: string;
  role: EngagementRole;
  offeringId: string | null;
}): string {
  return createHash("sha256")
    .update(
      JSON.stringify([
        input.organizationId,
        input.ownerId,
        input.projectId,
        input.role,
        input.offeringId ?? "",
      ]),
    )
    .digest("hex");
}

function engagements(database: Firestore) {
  return database.collection(ENGAGEMENTS_COLLECTION);
}

function parseEngagement(snapshot: DocumentSnapshot): ProjectEngagement | null {
  if (!snapshot.exists) {
    return null;
  }
  const parsed = engagementSchema.safeParse(snapshot.data());
  return parsed.success && parsed.data.id === snapshot.id ? parsed.data : null;
}

async function readEngagement(
  transaction: Transaction,
  database: Firestore,
  id: string,
): Promise<ProjectEngagement | null> {
  return parseEngagement(await transaction.get(engagements(database).doc(id)));
}

function sortRecent(records: ProjectEngagement[]): ProjectEngagement[] {
  return records.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

async function queryEngagements(
  database: Firestore,
  filters: ReadonlyArray<readonly [string, string]>,
): Promise<ProjectEngagement[]> {
  let query = engagements(database).limit(LIST_LIMIT);
  for (const [field, value] of filters) {
    query = query.where(field, "==", value);
  }
  const snapshot = await query.get();
  return sortRecent(
    snapshot.docs.flatMap((document) => {
      const record = parseEngagement(document);
      return record ? [record] : [];
    }),
  );
}

function expectRevision(
  current: ProjectEngagement | null,
  expected: number | undefined,
  conflict: () => Error,
) {
  if (expected !== undefined && (current?.revision ?? 0) !== expected) {
    throw conflict();
  }
}

/* ---------------------------------------------------------------- builder */

async function requireActiveBuilder(
  transaction: Transaction,
  database: Firestore,
  actorId: string,
) {
  const actor = await transaction.get(
    database.collection("builders").doc(actorId),
  );
  if (!actor.exists || isBuilderAccountDisabled(actor.data() ?? {})) {
    throw new BuildForbidden("Account is unavailable");
  }
}

async function readPublicOrganization(
  transaction: Transaction,
  database: Firestore,
  organizationId: string,
): Promise<OrganizationRecordV1 | null> {
  const organization = organizationFromSnapshot(
    await transaction.get(
      database.collection(ORGANIZATIONS_COLLECTION).doc(organizationId),
    ),
  );
  return organization && isPublicOrganization(organization)
    ? organization
    : null;
}

/** The brief exactly as published now; draft edits never reach a builder. */
async function readOpenBrief(
  transaction: Transaction,
  database: Firestore,
  organizationId: string,
  offeringId: string,
  now: Date,
): Promise<EngagementBrief> {
  const snapshot = await transaction.get(
    database
      .collection(ORGANIZATIONS_COLLECTION)
      .doc(organizationId)
      .collection("offerings")
      .doc(offeringId),
  );
  const stored = snapshot.exists
    ? offeringSchema.safeParse(snapshot.data())
    : null;
  if (!stored?.success || stored.data.state === "closed") {
    throw new BuildInvalid("This brief is no longer open");
  }
  const published = stored.data.publishedFields;
  if (!published || published.kind !== "project") {
    throw new BuildInvalid("This brief is no longer open");
  }
  if (published.deadline && Date.parse(published.deadline) <= now.getTime()) {
    throw new BuildInvalid("This brief's deadline has passed");
  }
  return {
    offeringId,
    title: published.title,
    description: published.description,
    deadline: published.deadline,
  };
}

/** Domain rules surface through each adapter's own error type. */
function underRules<T>(
  operation: () => T,
  toError: (message: string) => Error,
): T {
  try {
    return operation();
  } catch (error) {
    throw error instanceof EngagementRuleBroken
      ? toError(error.message)
      : error;
  }
}

const buildRule = (message: string) => new BuildInvalid(message);
const organizationRule = (message: string) =>
  new OrganizationTeamError(message, 422);

export async function executeBuilderEngagement(
  actorId: string,
  command: BuilderEngagementCommand,
  database: Firestore = adminDb,
  now: Date = new Date(),
): Promise<ProjectEngagement> {
  const actor: EngagementActor = { side: "builder", actorId, now };
  const conflict = () =>
    new BuildConflict("This engagement changed. Reload before acting.");
  return database.runTransaction(async (transaction) => {
    await requireActiveBuilder(transaction, database, actorId);
    if (command.action === "propose") {
      const organization = await readPublicOrganization(
        transaction,
        database,
        command.organizationId,
      );
      if (!organization) {
        throw new BuildInvalid("This organization isn't available");
      }
      if (organization.stewardship !== "stewarded") {
        throw new BuildInvalid(
          "Nobody manages this organization on Buffalo Projects yet, so nobody can confirm it",
        );
      }
      const project = await requireProjectAccess(
        transaction,
        command.project,
        actorId,
        "edit",
        database,
      );
      const brief = command.offeringId
        ? await readOpenBrief(
            transaction,
            database,
            organization.id,
            command.offeringId,
            now,
          )
        : null;
      const facts: ProposalFacts = {
        id: engagementId({
          organizationId: organization.id,
          ownerId: command.project.ownerId,
          projectId: command.project.projectId,
          role: command.role,
          offeringId: brief?.offeringId ?? null,
        }),
        organizationId: organization.id,
        organizationName: organization.displayName,
        ownerId: command.project.ownerId,
        projectId: command.project.projectId,
        projectTitle: project.title,
        role: command.role,
        brief,
      };
      const current = await readEngagement(transaction, database, facts.id);
      expectRevision(current, command.expectedRevision, conflict);
      const next = underRules(
        () => proposeEngagement(current, facts, command, actor),
        buildRule,
      );
      transaction.set(engagements(database).doc(next.id), next);
      return next;
    }
    const current = await readEngagement(transaction, database, command.id);
    if (!current) {
      throw new BuildForbidden("Engagement is unavailable");
    }
    await requireProjectAccess(
      transaction,
      { ownerId: current.ownerId, projectId: current.projectId },
      actorId,
      "edit",
      database,
    );
    expectRevision(current, command.expectedRevision, conflict);
    const next = underRules(
      () => applyEngagementCommand(current, command, actor),
      buildRule,
    );
    transaction.set(engagements(database).doc(next.id), next);
    return next;
  });
}

export async function listProjectEngagements(
  actorId: string,
  project: ProjectReference,
  database: Firestore = adminDb,
): Promise<ProjectEngagement[]> {
  await database.runTransaction(async (transaction) => {
    await requireActiveBuilder(transaction, database, actorId);
    await requireProjectAccess(transaction, project, actorId, "read", database);
  });
  return queryEngagements(database, [
    ["ownerId", project.ownerId],
    ["projectId", project.projectId],
  ]);
}

export async function listOwnedEngagements(
  actorId: string,
  database: Firestore = adminDb,
): Promise<ProjectEngagement[]> {
  return queryEngagements(database, [["ownerId", actorId]]);
}

/* ----------------------------------------------------------- organization */

async function authorizeOrganization(
  transaction: Transaction,
  database: Firestore,
  organizationId: string,
  subject: NetworkSubject,
  operation: OrganizationOperation,
): Promise<OrganizationRecordV1> {
  if (!organizationId || organizationId.includes("/")) {
    throw new OrganizationTeamError("Organization unavailable.", 404);
  }
  const root = database
    .collection(ORGANIZATIONS_COLLECTION)
    .doc(organizationId);
  const [organizationSnapshot, grantSnapshots] = await Promise.all([
    transaction.get(root),
    transaction.get(root.collection("grants")),
  ]);
  const organization = organizationFromSnapshot(organizationSnapshot);
  const grants = grantSnapshots.docs
    .map((snapshot) => parseGrantSnapshot(snapshot, organizationId))
    .filter((grant) => grant !== null);
  const writing = operation !== "read";
  if (
    !organization ||
    (writing && !subject.emailVerified) ||
    !authorizeOrganizationOperation({
      actor: { subjectId: subject.uid, kind: "person" },
      organizationId,
      grants,
      operation,
    }).allowed
  ) {
    throw new OrganizationTeamError("Organization unavailable.", 404);
  }
  return organization;
}

const builderHandleSchema = z.object({ handle: z.string().min(1) });

const publicProjectSchema = z.object({
  title: z.string(),
  privacy: z.enum(["public", "private", "link", "encrypted"]),
  slug: z.string().nullish(),
  coOwnerIds: z.array(z.string()).optional(),
  ownerPageVisible: z.array(z.string()).optional(),
  ownerPageHidden: z.array(z.string()).optional(),
});

/** Accepts a full or relative public Project link: /b/{handle}/{project}. */
export function parseProjectPath(
  value: string,
): { handle: string; projectRef: string } | null {
  let url: URL;
  try {
    url = new URL(value.trim(), "https://buffaloprojects.com");
  } catch {
    return null;
  }
  const segments = url.pathname.split("/").filter(Boolean);
  if (segments.length !== 3 || segments[0] !== "b") {
    return null;
  }
  try {
    const handle = decodeURIComponent(segments[1] ?? "");
    const projectRef = decodeURIComponent(segments[2] ?? "");
    return handle &&
      projectRef &&
      !handle.includes("/") &&
      !projectRef.includes("/")
      ? { handle, projectRef }
      : null;
  } catch {
    return null;
  }
}

/** Only public Projects of active builders can be found from a link. */
async function resolvePublicProject(
  transaction: Transaction,
  database: Firestore,
  projectUrl: string,
): Promise<{ reference: ProjectReference; title: string }> {
  const unavailable = () =>
    new OrganizationTeamError(
      "Paste the link to a public Buffalo Projects project page.",
      422,
    );
  const path = parseProjectPath(projectUrl);
  if (!path) {
    throw unavailable();
  }
  const builders = await transaction.get(
    database.collection("builders").where("handle", "==", path.handle).limit(1),
  );
  const builder = builders.docs[0];
  if (!builder?.exists || isBuilderAccountDisabled(builder.data() ?? {})) {
    throw unavailable();
  }
  const resolved = await resolveProjectReference(
    builder.id,
    path.projectRef,
    database,
    transaction,
  );
  const snapshot = resolved?.snapshot;
  const project = snapshot?.exists
    ? publicProjectSchema.safeParse(snapshot.data())
    : null;
  if (
    !resolved ||
    !snapshot ||
    !project?.success ||
    project.data.privacy !== "public" ||
    !ownerProfileIsPublic(builder.data() ?? {}) ||
    !isProjectVisibleOnBuilderPage(
      { ...project.data, builderId: resolved.storageOwnerId },
      builder.id,
    )
  ) {
    throw unavailable();
  }
  return {
    reference: { ownerId: resolved.storageOwnerId, projectId: snapshot.id },
    title: project.data.title,
  };
}

export async function executeOrganizationEngagement(
  organizationId: string,
  subject: NetworkSubject,
  command: OrganizationEngagementCommand,
  database: Firestore = adminDb,
  now: Date = new Date(),
): Promise<ProjectEngagement> {
  const actor: EngagementActor = {
    side: "organization",
    actorId: subject.uid,
    now,
  };
  const conflict = () =>
    new OrganizationTeamError(
      "This engagement changed. Reload before acting.",
      409,
    );
  return database.runTransaction(async (transaction) => {
    const organization = await authorizeOrganization(
      transaction,
      database,
      organizationId,
      subject,
      "publish",
    );
    if (command.action === "propose") {
      if (!isPublicOrganization(organization)) {
        throw new OrganizationTeamError(
          "Publish your organization before connecting projects.",
          422,
        );
      }
      const project = await resolvePublicProject(
        transaction,
        database,
        command.projectUrl,
      );
      const facts: ProposalFacts = {
        id: engagementId({
          organizationId,
          ownerId: project.reference.ownerId,
          projectId: project.reference.projectId,
          role: command.role,
          offeringId: null,
        }),
        organizationId,
        organizationName: organization.displayName,
        ownerId: project.reference.ownerId,
        projectId: project.reference.projectId,
        projectTitle: project.title,
        role: command.role,
        brief: null,
      };
      const current = await readEngagement(transaction, database, facts.id);
      expectRevision(current, command.expectedRevision, conflict);
      const next = underRules(
        () => proposeEngagement(current, facts, command, actor),
        organizationRule,
      );
      transaction.set(engagements(database).doc(next.id), next);
      return next;
    }
    const current = await readEngagement(transaction, database, command.id);
    if (!current || current.organizationId !== organizationId) {
      throw new OrganizationTeamError("Engagement unavailable.", 404);
    }
    expectRevision(current, command.expectedRevision, conflict);
    const next = underRules(
      () => applyEngagementCommand(current, command, actor),
      organizationRule,
    );
    transaction.set(engagements(database).doc(next.id), next);
    return next;
  });
}

export async function listOrganizationEngagements(
  organizationId: string,
  subject: NetworkSubject,
  database: Firestore = adminDb,
): Promise<ProjectEngagement[]> {
  await database.runTransaction((transaction) =>
    authorizeOrganization(
      transaction,
      database,
      organizationId,
      subject,
      "read",
    ),
  );
  return queryEngagements(database, [["organizationId", organizationId]]);
}

/* ----------------------------------------------------------------- public */

const ownerPrivacyFieldsSchema = z.object({
  privacy: builderPrivacySchema.optional().catch(undefined),
  profilePublic: z.boolean().optional().catch(undefined),
  showInDirectory: z.boolean().optional().catch(undefined),
});

function ownerProfileIsPublic(ownerData: DocumentData): boolean {
  const fields = ownerPrivacyFieldsSchema.safeParse(ownerData);
  return (
    publicProfilesOpen() &&
    fields.success &&
    resolveBuilderPrivacy(
      fields.data.privacy,
      fields.data.profilePublic === true,
    ) === "public"
  );
}

/**
 * Public and listed. An owner who opted out of the directory is not surfaced
 * on Organization pages either, even with a public profile.
 */
function ownerProfileIsPublicAndListed(ownerData: DocumentData): boolean {
  const fields = ownerPrivacyFieldsSchema.safeParse(ownerData);
  return (
    fields.success &&
    fields.data.showInDirectory !== false &&
    ownerProfileIsPublic(ownerData)
  );
}

/**
 * The public path of a Project whose credit may be shown. Readers that have
 * not already passed the profile's own visibility check (an Organization page)
 * also require the owner's profile to be public and listed in the directory,
 * so a link-only, private, or unlisted profile's work never surfaces there.
 */
async function publicProjectPath(
  database: Firestore,
  ownerId: string,
  projectId: string,
  options: { requirePublicOwner: boolean },
  preloaded?: readonly [DocumentSnapshot, DocumentSnapshot],
): Promise<string | null> {
  const [owner, project] =
    preloaded ??
    (await Promise.all([
      database.collection("builders").doc(ownerId).get(),
      projectDocument(ownerId, projectId, database).get(),
    ]));
  const ownerData = owner.data() ?? {};
  const handle = builderHandleSchema.safeParse(ownerData);
  const parsed = project.exists
    ? publicProjectSchema.safeParse(project.data())
    : null;
  if (
    !owner.exists ||
    !handle.success ||
    isBuilderAccountDisabled(ownerData) ||
    (options.requirePublicOwner && !ownerProfileIsPublicAndListed(ownerData)) ||
    !parsed?.success ||
    parsed.data.privacy !== "public"
  ) {
    return null;
  }
  return `/b/${encodeURIComponent(handle.data.handle)}/${encodeURIComponent(
    parsed.data.slug || projectId,
  )}`;
}

async function publicOrganization(
  database: Firestore,
  organizationId: string,
): Promise<OrganizationRecordV1 | null> {
  const snapshot = await database
    .collection(ORGANIZATIONS_COLLECTION)
    .doc(organizationId)
    .get();
  try {
    const organization = organizationFromSnapshot(snapshot);
    return organization && isPublicOrganization(organization)
      ? organization
      : null;
  } catch (error) {
    // A malformed Organization loses its public credits instead of the page.
    console.error("[projectEngagements] unreadable organization", {
      organizationId,
      error,
    });
    return null;
  }
}

function credit(
  engagement: ProjectEngagement,
  organization: OrganizationRecordV1,
  projectPath: string,
): PublicEngagementCredit {
  return {
    id: engagement.id,
    role: engagement.role,
    label: engagementRoleLabels[engagement.role],
    organizationId: organization.id,
    organizationName: organization.displayName,
    organizationSlug: organization.slug,
    projectTitle: engagement.projectTitle,
    projectPath,
    creditedAt: creditedAt(engagement),
  };
}

/** Every public read re-checks both sides' current visibility. */
export async function listOrganizationCredits(
  organizationId: string,
  database: Firestore = adminDb,
): Promise<PublicEngagementCredit[]> {
  const organization = await publicOrganization(database, organizationId);
  if (!organization) {
    return [];
  }
  const records = (
    await queryEngagements(database, [["organizationId", organizationId]])
  ).filter(isPubliclyCredited);
  // One getAll for every owner and Project instead of two reads per credit.
  const references = records.flatMap((record) => [
    database.collection("builders").doc(record.ownerId),
    projectDocument(record.ownerId, record.projectId, database),
  ]);
  const documents = references.length
    ? await database.getAll(...references)
    : [];
  const byPath = new Map(
    documents.map((document) => [document.ref.path, document]),
  );
  const credits = await Promise.all(
    records.map(async (record, index) => {
      const owner = byPath.get(references[index * 2]?.path ?? "");
      const project = byPath.get(references[index * 2 + 1]?.path ?? "");
      const path = await publicProjectPath(
        database,
        record.ownerId,
        record.projectId,
        { requirePublicOwner: true },
        owner && project ? [owner, project] : undefined,
      );
      return path ? credit(record, organization, path) : null;
    }),
  );
  return credits.filter((value) => value !== null);
}

export async function listProjectCredits(
  project: ProjectReference,
  database: Firestore = adminDb,
): Promise<PublicEngagementCredit[]> {
  // The Project page already admitted this reader, including link tokens.
  const path = await publicProjectPath(
    database,
    project.ownerId,
    project.projectId,
    { requirePublicOwner: false },
  );
  if (!path) {
    return [];
  }
  const records = (
    await queryEngagements(database, [
      ["ownerId", project.ownerId],
      ["projectId", project.projectId],
    ])
  ).filter(isPubliclyCredited);
  const credits = await Promise.all(
    records.map(async (record) => {
      const organization = await publicOrganization(
        database,
        record.organizationId,
      );
      return organization ? credit(record, organization, path) : null;
    }),
  );
  return credits.filter((value) => value !== null);
}

/** Public project pages know the owner by handle, not by account id. */
export async function listProjectCreditsForHandle(
  handle: string,
  projectId: string,
  database: Firestore = adminDb,
): Promise<PublicEngagementCredit[]> {
  const builders = await database
    .collection("builders")
    .where("handle", "==", handle)
    .limit(1)
    .get();
  const owner = builders.docs[0];
  if (!owner || isBuilderAccountDisabled(owner.data() ?? {})) {
    return [];
  }
  const resolved = await resolveProjectReference(owner.id, projectId, database);
  const visible = resolved
    ? publicProjectSchema.safeParse(resolved.snapshot.data())
    : null;
  if (
    !resolved ||
    !visible?.success ||
    !isProjectVisibleOnBuilderPage(
      { ...visible.data, builderId: resolved.storageOwnerId },
      owner.id,
    )
  ) {
    return [];
  }
  const credits = await listProjectCredits(
    { ownerId: resolved.storageOwnerId, projectId: resolved.snapshot.id },
    database,
  );
  const projectPath = `/b/${encodeURIComponent(handle)}/${encodeURIComponent(visible.data.slug || resolved.snapshot.id)}`;
  return credits.map((credit) => ({ ...credit, projectPath }));
}

/** A Project a profile reader can already see, keyed by its storage owner. */
export interface ProfileCreditProject {
  readonly ownerId: string;
  readonly projectId: string;
  /** Canonical path on the profile that already admitted this Project. */
  readonly projectPath?: string;
}

/**
 * Organization credits for a person's profile: the top rung of the proof
 * ladder. Callers pass only Projects this reader can already see on the
 * profile (the profile resolver applies link tokens and page presence). Each
 * credit is then rechecked exactly as on the Project page: both sides opted
 * in, the credited state reached, the Organization public, and the Project
 * public with an active owner. Link-only Projects carry no credit.
 */
export async function listProfileCredits(
  projects: readonly ProfileCreditProject[],
  database: Firestore = adminDb,
): Promise<PublicEngagementCredit[]> {
  const wanted = new Map<string, Set<string>>();
  const admittedPaths = new Map<string, string>();
  for (const { ownerId, projectId, projectPath } of projects) {
    const ids = wanted.get(ownerId) ?? new Set<string>();
    ids.add(projectId);
    wanted.set(ownerId, ids);
    if (projectPath) {
      admittedPaths.set(`${ownerId}/${projectId}`, projectPath);
    }
  }
  const records = (
    await Promise.all(
      [...wanted].map(async ([ownerId, projectIds]) =>
        (await queryEngagements(database, [["ownerId", ownerId]])).filter(
          (record) =>
            projectIds.has(record.projectId) && isPubliclyCredited(record),
        ),
      ),
    )
  ).flat();
  const paths = new Map<string, Promise<string | null>>();
  const organizations = new Map<string, Promise<OrganizationRecordV1 | null>>();
  const credits = await Promise.all(
    records.map(async (record) => {
      const projectKey = `${record.ownerId}/${record.projectId}`;
      if (!paths.has(projectKey)) {
        paths.set(
          projectKey,
          publicProjectPath(database, record.ownerId, record.projectId, {
            requirePublicOwner: false,
          }),
        );
      }
      if (!organizations.has(record.organizationId)) {
        organizations.set(
          record.organizationId,
          publicOrganization(database, record.organizationId),
        );
      }
      const [path, organization] = await Promise.all([
        paths.get(projectKey),
        organizations.get(record.organizationId),
      ]);
      return path && organization
        ? credit(record, organization, admittedPaths.get(projectKey) ?? path)
        : null;
    }),
  );
  return credits
    .filter((value) => value !== null)
    .sort((a, b) => b.creditedAt.localeCompare(a.creditedAt));
}
