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

import { readPartyAuthority } from "./authority";
import {
  engagementPartyRoleLabels,
  engagementRoleLabels,
  engagementSchema,
  type BuilderEngagementCommand,
  type EngagementBrief,
  type EngagementRole,
  type EngagementSide,
  type EngagementView,
  type OrganizationEngagementCommand,
  type PartyKind,
  type PartyReference,
  type ProjectEngagement,
  type PublicEngagementCredit,
  type PublicParty,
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

import { isBuilderAccountDisabled } from "@/domain/builderStatus";
import { publicProfilesOpen } from "@/domain/publicProfiles";
import type { NetworkSubject } from "@/lib/http/networkAuth";
import {
  BuildConflict,
  BuildForbidden,
  BuildInvalid,
} from "@/lib/operationErrors";
import type { OrganizationRecordV1 } from "@/organizations/contracts";
import { OrganizationTeamError } from "@/organizations/managementErrors";
import { isPublicOrganization } from "@/organizations/policy";
import { readOpenOrganizationBrief } from "@/organizations/publishedOfferings";
import { organizationFromSnapshot } from "@/organizations/repository";
import { ORGANIZATIONS_COLLECTION } from "@/organizations/storagePaths";
import { readOpenAsk } from "@/projectAsks/service";
import {
  projectPageIsPublic,
  requireProjectAccess,
  type ProjectAccess,
} from "@/projects/authority";
import {
  projectCreditSourceSchema,
  publicCreditOwnerIsPublic,
  publicProjectCreditPath,
  type PublicCreditProject,
} from "@/projects/publicCredits";
import {
  projectAuthoritySchema,
  projectRelationship,
  type ProjectAuthority,
} from "@/projects/relationships";
import {
  resolveProjectReference,
  isProjectVisibleOnBuilderPage,
  projectDocument,
} from "@/projects/repository";
import { adminDb } from "@/services/firebaseAdmin";

export const ENGAGEMENTS_COLLECTION = "projectEngagements";
const LIST_LIMIT = 200;

/**
 * One record per party, Project and role. A second brief answered in the same
 * role reopens the record once it is closed; it never makes a second one.
 */
export function engagementId(input: {
  partyKind: PartyKind;
  partyId: string;
  ownerId: string;
  projectId: string;
  role: EngagementRole;
}): string {
  return createHash("sha256")
    .update(
      JSON.stringify([
        input.partyKind,
        input.partyId,
        input.ownerId,
        input.projectId,
        input.role,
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

/**
 * The most recently changed engagements that match, newest first. The order
 * is applied before the limit, so a long history drops its oldest records,
 * not arbitrary ones. Each filter combination has an index in
 * firestore.indexes.json.
 */
export async function queryEngagements(
  database: Firestore,
  filters: ReadonlyArray<readonly [string, string]>,
): Promise<ProjectEngagement[]> {
  let query = engagements(database).orderBy("updatedAt", "desc");
  for (const [field, value] of filters) {
    query = query.where(field, "==", value);
  }
  const snapshot = await query.limit(LIST_LIMIT).get();
  return snapshot.docs.flatMap((document) => {
    const record = parseEngagement(document);
    return record ? [record] : [];
  });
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

const BOTH_SIDES =
  "You act for both sides of this engagement. Someone else has to sign for the other side.";

/** Nobody signs for an Organization and for a Project it is engaged with. */
async function refuseOrganizationGrantHolder(
  transaction: Transaction,
  database: Firestore,
  organizationId: string,
  actorId: string,
  refuse: Error,
) {
  const { allowed } = await readPartyAuthority(
    transaction,
    database,
    { kind: "organization", id: organizationId },
    { uid: actorId, emailVerified: true },
    "read",
  );
  if (allowed) {
    throw refuse;
  }
}
const organizationRule = (message: string) =>
  new OrganizationTeamError(message, 422);

const projectTitleSchema = z.object({ title: z.string() });

const builderFieldsSchema = z.object({
  name: z.string().trim().min(1).optional(),
  handle: z.string().trim().min(1).optional(),
});

/** A builder as another side may name them: their name and handle. */
function builderOf(data: DocumentData | undefined): {
  name: string;
  handle: string | null;
} {
  const parsed = builderFieldsSchema.safeParse(data ?? {});
  return {
    name: (parsed.success ? parsed.data.name : undefined) ?? "A builder",
    handle: (parsed.success ? parsed.data.handle : undefined) ?? null,
  };
}

/** A Project whose owner is still here; null when either is gone. */
async function readProject(
  transaction: Transaction,
  database: Firestore,
  reference: ProjectReference,
): Promise<ProjectAccess | null> {
  const [owner, document] = await Promise.all([
    transaction.get(database.collection("builders").doc(reference.ownerId)),
    transaction.get(
      projectDocument(reference.ownerId, reference.projectId, database),
    ),
  ]);
  const parsed = projectAuthoritySchema.safeParse(document.data());
  return owner.exists &&
    !isBuilderAccountDisabled(owner.data() ?? {}) &&
    document.exists &&
    parsed.success
    ? {
        ...parsed.data,
        pageIsPublic: projectPageIsPublic(
          reference.ownerId,
          owner.data(),
          parsed.data,
        ),
      }
    : null;
}

/** A person's own published need ask, frozen as it reads now. */
async function readOpenAskBrief(
  transaction: Transaction,
  database: Firestore,
  personId: string,
  askId: string,
  now: Date,
  unavailable: (message: string) => Error,
): Promise<EngagementBrief> {
  const ask = await readOpenAsk(askId, transaction, now, database);
  if (!ask || ask.ownerId !== personId || ask.kind !== "need") {
    throw unavailable("This brief is no longer open");
  }
  const project = await readProject(transaction, database, ask.project);
  if (!project?.pageIsPublic) {
    throw unavailable("This brief is no longer open");
  }
  return {
    source: "ask",
    id: ask.id,
    title: ask.title,
    description: ask.text,
    deadline: ask.expiresOn,
  };
}

async function readOpenBrief(
  transaction: Transaction,
  database: Firestore,
  party: { kind: PartyKind; id: string },
  briefId: string,
  now: Date,
  unavailable: (message: string) => Error,
): Promise<EngagementBrief> {
  if (party.kind === "builder") {
    return readOpenAskBrief(
      transaction,
      database,
      party.id,
      briefId,
      now,
      unavailable,
    );
  }
  const offering = await readOpenOrganizationBrief(
    transaction,
    database,
    party.id,
    briefId,
    now,
    unavailable,
  );
  return {
    source: "offering",
    id: offering.offeringId,
    title: offering.title,
    description: offering.description,
    deadline: offering.deadline,
  };
}

/** Writes a proposal, or reopens a closed record, inside the caller's transaction. */
async function writeProposal(
  transaction: Transaction,
  database: Firestore,
  facts: ProposalFacts,
  command: {
    readonly expectedRevision?: number | undefined;
    readonly message: string;
    readonly showCredit: boolean;
  },
  actor: EngagementActor,
  conflict: () => Error,
  rule: (message: string) => Error,
): Promise<ProjectEngagement> {
  const current = await readEngagement(transaction, database, facts.id);
  expectRevision(current, command.expectedRevision, conflict);
  const next = underRules(
    () => proposeEngagement(current, facts, command, actor),
    rule,
  );
  transaction.set(engagements(database).doc(next.id), next);
  return next;
}

/** An Organization someone manages, so someone can answer for it. */
async function resolveNamedOrganization(
  transaction: Transaction,
  database: Firestore,
  organizationId: string,
): Promise<{ kind: "organization"; id: string }> {
  const organization = await readPublicOrganization(
    transaction,
    database,
    organizationId,
  );
  if (!organization) {
    throw new BuildInvalid("This organization isn't available");
  }
  if (organization.stewardship !== "stewarded") {
    throw new BuildInvalid(
      "Nobody manages this organization on Buffalo Projects yet, so nobody can confirm it",
    );
  }
  return { kind: "organization", id: organization.id };
}

/** A person named by handle, who can answer: active, with a profile, not an owner here. */
async function resolveNamedBuilder(
  transaction: Transaction,
  database: Firestore,
  reference: Extract<PartyReference, { kind: "builder" }>,
  actorId: string,
  project: ProjectAuthority,
  projectOwnerId: string,
): Promise<{ kind: "builder"; id: string }> {
  const handle = reference.handle.replace(/^@/u, "");
  const found = await transaction.get(
    database.collection("builders").where("handle", "==", handle).limit(1),
  );
  const person = found.docs[0];
  if (!person?.exists || isBuilderAccountDisabled(person.data())) {
    throw new BuildInvalid("No builder has that handle");
  }
  if (person.id === actorId) {
    throw new BuildInvalid("Name someone else, not yourself");
  }
  const relationship = projectRelationship(projectOwnerId, project, person.id);
  if (relationship === "owner" || relationship === "co_owner") {
    throw new BuildInvalid("They already own this project");
  }
  return { kind: "builder", id: person.id };
}

async function proposeAsProject(
  transaction: Transaction,
  database: Firestore,
  actorId: string,
  command: Extract<BuilderEngagementCommand, { action: "propose" }>,
  actor: EngagementActor,
  conflict: () => Error,
): Promise<ProjectEngagement> {
  const project = await requireProjectAccess(
    transaction,
    command.project,
    actorId,
    "edit",
    database,
  );
  const party =
    command.party.kind === "organization"
      ? await resolveNamedOrganization(
          transaction,
          database,
          command.party.organizationId,
        )
      : await resolveNamedBuilder(
          transaction,
          database,
          command.party,
          actorId,
          project,
          command.project.ownerId,
        );
  if (party.kind === "organization") {
    await refuseOrganizationGrantHolder(
      transaction,
      database,
      party.id,
      actorId,
      new BuildInvalid(BOTH_SIDES),
    );
  }
  const brief = command.briefId
    ? await readOpenBrief(
        transaction,
        database,
        party,
        command.briefId,
        actor.now,
        buildRule,
      )
    : null;
  const facts: ProposalFacts = {
    id: engagementId({
      partyKind: party.kind,
      partyId: party.id,
      ownerId: command.project.ownerId,
      projectId: command.project.projectId,
      role: command.role,
    }),
    partyKind: party.kind,
    partyId: party.id,
    ownerId: command.project.ownerId,
    projectId: command.project.projectId,
    role: command.role,
    brief,
  };
  return writeProposal(
    transaction,
    database,
    facts,
    command,
    actor,
    conflict,
    buildRule,
  );
}

/** A person answers a public Project's open ask with the part they would take. */
async function proposeFromAsk(
  transaction: Transaction,
  database: Firestore,
  actorId: string,
  command: Extract<BuilderEngagementCommand, { action: "propose_from_ask" }>,
  actor: EngagementActor,
  conflict: () => Error,
): Promise<ProjectEngagement> {
  // While public pages are closed, an ask takes no one new.
  if (!publicProfilesOpen()) {
    throw new BuildInvalid("This ask is no longer open");
  }
  const ask = await readOpenAsk(
    command.askId,
    transaction,
    actor.now,
    database,
  );
  const project = ask
    ? await readProject(transaction, database, ask.project)
    : null;
  if (!ask || !project?.pageIsPublic) {
    throw new BuildInvalid("This ask is no longer open");
  }
  const person = await transaction.get(
    database.collection("builders").doc(actorId),
  );
  if (!builderOf(person.data()).handle) {
    throw new BuildInvalid(
      "Make your profile first, so there is a page to credit",
    );
  }
  const relationship = projectRelationship(
    ask.project.ownerId,
    project,
    actorId,
  );
  if (relationship === "owner" || relationship === "co_owner") {
    throw new BuildInvalid("This is your own project");
  }
  const brief = command.briefId
    ? await readOpenAskBrief(
        transaction,
        database,
        actorId,
        command.briefId,
        actor.now,
        buildRule,
      )
    : null;
  const facts: ProposalFacts = {
    id: engagementId({
      partyKind: "builder",
      partyId: actorId,
      ownerId: ask.project.ownerId,
      projectId: ask.project.projectId,
      role: command.role,
    }),
    partyKind: "builder",
    partyId: actorId,
    ownerId: ask.project.ownerId,
    projectId: ask.project.projectId,
    role: command.role,
    brief,
  };
  return writeProposal(
    transaction,
    database,
    facts,
    command,
    actor,
    conflict,
    buildRule,
  );
}

/**
 * Which side a signed-in builder acts for on an existing engagement: the
 * party when it names them, else the Project's people when they can edit it.
 */
async function builderSide(
  transaction: Transaction,
  database: Firestore,
  current: ProjectEngagement,
  actorId: string,
): Promise<EngagementSide> {
  if (current.partyKind === "builder" && current.partyId === actorId) {
    const { allowed } = await readPartyAuthority(
      transaction,
      database,
      {
        kind: "builder",
        id: actorId,
        project: { ownerId: current.ownerId, projectId: current.projectId },
      },
      { uid: actorId, emailVerified: true },
      "publish",
    );
    if (!allowed) {
      throw new BuildForbidden("Engagement is unavailable");
    }
    return "party";
  }
  await requireProjectAccess(
    transaction,
    { ownerId: current.ownerId, projectId: current.projectId },
    actorId,
    "edit",
    database,
  );
  if (current.partyKind === "organization") {
    await refuseOrganizationGrantHolder(
      transaction,
      database,
      current.partyId,
      actorId,
      new BuildForbidden("Engagement is unavailable"),
    );
  }
  return "project";
}

export async function executeBuilderEngagement(
  actorId: string,
  command: BuilderEngagementCommand,
  database: Firestore = adminDb,
  now: Date = new Date(),
): Promise<ProjectEngagement> {
  const conflict = () =>
    new BuildConflict("This engagement changed. Reload before acting.");
  return database.runTransaction(async (transaction) => {
    await requireActiveBuilder(transaction, database, actorId);
    if (command.action === "propose") {
      return proposeAsProject(
        transaction,
        database,
        actorId,
        command,
        { side: "project", actorId, now },
        conflict,
      );
    }
    if (command.action === "propose_from_ask") {
      return proposeFromAsk(
        transaction,
        database,
        actorId,
        command,
        { side: "party", actorId, now },
        conflict,
      );
    }
    const current = await readEngagement(transaction, database, command.id);
    if (!current) {
      throw new BuildForbidden("Engagement is unavailable");
    }
    const side = await builderSide(transaction, database, current, actorId);
    expectRevision(current, command.expectedRevision, conflict);
    const next = underRules(
      () => applyEngagementCommand(current, command, { side, actorId, now }),
      buildRule,
    );
    transaction.set(engagements(database).doc(next.id), next);
    return next;
  });
}

async function readParty(
  transaction: Transaction,
  database: Firestore,
  organizationId: string,
  subject: NetworkSubject,
  operation: "read" | "publish",
): Promise<OrganizationRecordV1> {
  if (!organizationId || organizationId.includes("/")) {
    throw new OrganizationTeamError("Organization unavailable.", 404);
  }
  const { organization, allowed } = await readPartyAuthority(
    transaction,
    database,
    { kind: "organization", id: organizationId },
    subject,
    operation,
  );
  if (!organization || !allowed) {
    throw new OrganizationTeamError("Organization unavailable.", 404);
  }
  return organization;
}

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
): Promise<{ reference: ProjectReference }> {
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
    ? projectCreditSourceSchema.safeParse(snapshot.data())
    : null;
  if (
    !resolved ||
    !snapshot ||
    !project?.success ||
    project.data.privacy !== "public" ||
    !publicCreditOwnerIsPublic(builder.data() ?? {}) ||
    !isProjectVisibleOnBuilderPage(
      { ...project.data, builderId: resolved.storageOwnerId },
      builder.id,
    )
  ) {
    throw unavailable();
  }
  return {
    reference: { ownerId: resolved.storageOwnerId, projectId: snapshot.id },
  };
}

/** Whoever owns or co-owns a Project cannot also answer for an Organization engaged with it. */
async function refuseProjectOwner(
  transaction: Transaction,
  database: Firestore,
  reference: ProjectReference,
  actorId: string,
) {
  const project = await readProject(transaction, database, reference);
  const relationship = project
    ? projectRelationship(reference.ownerId, project, actorId)
    : null;
  if (relationship === "owner" || relationship === "co_owner") {
    throw new OrganizationTeamError(BOTH_SIDES, 422);
  }
}

export async function executeOrganizationEngagement(
  organizationId: string,
  subject: NetworkSubject,
  command: OrganizationEngagementCommand,
  database: Firestore = adminDb,
  now: Date = new Date(),
): Promise<ProjectEngagement> {
  const actor: EngagementActor = { side: "party", actorId: subject.uid, now };
  const conflict = () =>
    new OrganizationTeamError(
      "This engagement changed. Reload before acting.",
      409,
    );
  return database.runTransaction(async (transaction) => {
    const organization = await readParty(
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
      await refuseProjectOwner(
        transaction,
        database,
        project.reference,
        subject.uid,
      );
      const facts: ProposalFacts = {
        id: engagementId({
          partyKind: "organization",
          partyId: organizationId,
          ownerId: project.reference.ownerId,
          projectId: project.reference.projectId,
          role: command.role,
        }),
        partyKind: "organization",
        partyId: organizationId,
        ownerId: project.reference.ownerId,
        projectId: project.reference.projectId,
        role: command.role,
        brief: null,
      };
      return writeProposal(
        transaction,
        database,
        facts,
        command,
        actor,
        conflict,
        organizationRule,
      );
    }
    const current = await readEngagement(transaction, database, command.id);
    if (
      !current ||
      current.partyKind !== "organization" ||
      current.partyId !== organizationId
    ) {
      throw new OrganizationTeamError("Engagement unavailable.", 404);
    }
    await refuseProjectOwner(
      transaction,
      database,
      { ownerId: current.ownerId, projectId: current.projectId },
      subject.uid,
    );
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
    readParty(transaction, database, organizationId, subject, "read"),
  );
  return (
    await queryEngagements(database, [["partyId", organizationId]])
  ).filter((record) => record.partyKind === "organization");
}

/** What is still moving, or signed, between a party and its Projects. */
const OPEN_STATES: ReadonlySet<ProjectEngagement["state"]> = new Set([
  "proposed",
  "active",
  "delivered",
  "accepted",
]);

async function readPublicOrganizationRecord(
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

async function publicParty(
  database: Firestore,
  kind: PartyKind,
  id: string,
): Promise<PublicParty | null> {
  if (kind === "organization") {
    const organization = await readPublicOrganizationRecord(database, id);
    return organization
      ? {
          kind,
          id,
          name: organization.displayName,
          path: organization.slug
            ? `/organizations/${encodeURIComponent(organization.slug)}`
            : null,
        }
      : null;
  }
  const person = await database.collection("builders").doc(id).get();
  const { name, handle } = builderOf(person.data());
  return person.exists &&
    handle &&
    !isBuilderAccountDisabled(person.data() ?? {}) &&
    publicCreditOwnerIsPublic(person.data() ?? {})
    ? {
        kind,
        id,
        name,
        // While builder pages are closed (PUBLIC_PROFILES_OPEN) the page
        // 404s, so the name stands without a link.
        path: publicProfilesOpen() ? `/b/${encodeURIComponent(handle)}` : null,
      }
    : null;
}

/** Each party is read once per call, however many credits name it. */
function partyReader(database: Firestore) {
  const parties = new Map<string, Promise<PublicParty | null>>();
  return (kind: PartyKind, id: string) => {
    const key = `${kind}:${id}`;
    const cached = parties.get(key);
    if (cached) {
      return cached;
    }
    const read = publicParty(database, kind, id);
    parties.set(key, read);
    return read;
  };
}

function credit(
  engagement: ProjectEngagement,
  party: PublicParty,
  project: PublicCreditProject,
  builderName: string | null = null,
): PublicEngagementCredit {
  return {
    id: engagement.id,
    builderName,
    role: engagement.role,
    label: engagementRoleLabels[engagement.role],
    partyLabel: engagementPartyRoleLabels[engagement.role],
    party,
    projectTitle: project.title,
    projectPath: project.path,
    creditedAt: creditedAt(engagement),
  };
}

function builderCounterpart(data: DocumentData | undefined): {
  name: string;
  path: string | null;
} {
  const { name, handle } = builderOf(data);
  // A name links only to a page that opens: builder pages are open
  // (PUBLIC_PROFILES_OPEN) and this person's page is public.
  const linked =
    handle && publicProfilesOpen() && publicCreditOwnerIsPublic(data ?? {});
  return { name, path: linked ? `/b/${encodeURIComponent(handle)}` : null };
}

function organizationCounterpart(stored: DocumentSnapshot | undefined): {
  name: string;
  path: string | null;
} {
  try {
    const organization = stored ? organizationFromSnapshot(stored) : null;
    return {
      name: organization?.displayName ?? "An organization",
      path: organization?.slug
        ? `/organizations/${encodeURIComponent(organization.slug)}`
        : null,
    };
  } catch {
    return { name: "An organization", path: null };
  }
}

/**
 * Each engagement as one side reads it, with the other side by name. A
 * record whose other account is gone is left out, not shown nameless.
 */
async function engagementViews(
  database: Firestore,
  records: readonly ProjectEngagement[],
  viewer: EngagementSide,
): Promise<EngagementView[]> {
  const people = [
    ...new Set(
      records.flatMap((record) =>
        record.partyKind === "builder" && viewer === "project"
          ? [record.ownerId, record.partyId]
          : [record.ownerId],
      ),
    ),
  ];
  const organizationIds = [
    ...new Set(
      records.flatMap((record) =>
        record.partyKind === "organization" && viewer === "project"
          ? [record.partyId]
          : [],
      ),
    ),
  ];
  const [peopleDocs, organizationDocs, projectDocs, paths] = await Promise.all([
    people.length
      ? database.getAll(
          ...people.map((id) => database.collection("builders").doc(id)),
        )
      : [],
    organizationIds.length
      ? database.getAll(
          ...organizationIds.map((id) =>
            database.collection(ORGANIZATIONS_COLLECTION).doc(id),
          ),
        )
      : [],
    records.length
      ? database.getAll(
          ...records.map((record) =>
            projectDocument(record.ownerId, record.projectId, database),
          ),
        )
      : [],
    Promise.all(
      records.map((record) =>
        publicProjectCreditPath(
          database,
          record.ownerId,
          record.projectId,
          "admitted-project",
        ),
      ),
    ),
  ]);
  const builders = new Map(
    peopleDocs.map((document) => [document.id, document]),
  );
  const organizations = new Map(
    organizationDocs.map((document) => [document.id, document]),
  );
  return records.flatMap((record, index) => {
    const owner = builders.get(record.ownerId);
    if (!owner?.exists || isBuilderAccountDisabled(owner.data() ?? {})) {
      return [];
    }
    const counterpart = (() => {
      if (viewer === "party") {
        return builderCounterpart(owner.data());
      }
      if (record.partyKind === "builder") {
        const person = builders.get(record.partyId);
        return person?.exists && !isBuilderAccountDisabled(person.data() ?? {})
          ? builderCounterpart(person.data())
          : null;
      }
      return organizationCounterpart(organizations.get(record.partyId));
    })();
    if (!counterpart) {
      return [];
    }
    const title = projectTitleSchema.safeParse(projectDocs[index]?.data());
    return [
      {
        ...record,
        viewer,
        counterpart,
        projectTitle: title.success ? title.data.title : "A removed project",
        // The page 404s while builder pages are closed; the title still reads.
        projectPath: publicProfilesOpen() ? (paths[index]?.path ?? null) : null,
      },
    ];
  });
}

export async function listProjectEngagements(
  actorId: string,
  project: ProjectReference,
  database: Firestore = adminDb,
): Promise<EngagementView[]> {
  await database.runTransaction(async (transaction) => {
    await requireActiveBuilder(transaction, database, actorId);
    // What the two sides said to each other is for the people who sign for the
    // Project, not for those who only collaborate on it.
    await requireProjectAccess(transaction, project, actorId, "edit", database);
  });
  return engagementViews(
    database,
    await queryEngagements(database, [
      ["ownerId", project.ownerId],
      ["projectId", project.projectId],
    ]),
    "project",
  );
}

/** Every engagement on Projects this builder owns. */
export async function listOwnedEngagements(
  actorId: string,
  database: Firestore = adminDb,
): Promise<EngagementView[]> {
  return engagementViews(
    database,
    await queryEngagements(database, [["ownerId", actorId]]),
    "project",
  );
}

/** Every engagement that names this builder as the party. */
export async function listPartyEngagements(
  actorId: string,
  database: Firestore = adminDb,
): Promise<EngagementView[]> {
  return engagementViews(
    database,
    (await queryEngagements(database, [["partyId", actorId]])).filter(
      (record) => record.partyKind === "builder",
    ),
    "party",
  );
}

/**
 * The Organization's side of its engagements, for the people whose grant
 * lets them answer for it: what waits on it, what is moving, what is signed.
 */
export async function listOrganizationEngagementViews(
  organizationId: string,
  subject: NetworkSubject,
  database: Firestore = adminDb,
): Promise<EngagementView[]> {
  return engagementViews(
    database,
    (
      await listOrganizationEngagements(organizationId, subject, database)
    ).filter((record) => OPEN_STATES.has(record.state)),
    "party",
  );
}

/** Every public read re-checks both sides' current visibility. */
export async function listOrganizationCredits(
  organizationId: string,
  database: Firestore = adminDb,
): Promise<PublicEngagementCredit[]> {
  const party = await publicParty(database, "organization", organizationId);
  if (!party) {
    return [];
  }
  const records = (
    await queryEngagements(database, [["partyId", organizationId]])
  ).filter(
    (record) =>
      record.partyKind === "organization" && isPubliclyCredited(record),
  );
  return creditsOnDirectoryPaths(database, records, () => party);
}

/**
 * Credits seen from a page that lists Projects across builders (an
 * Organization's, or a person's own). The Project's owner must be public and
 * listed, so an unlisted profile's work never surfaces there.
 */
async function creditsOnDirectoryPaths(
  database: Firestore,
  records: readonly ProjectEngagement[],
  partyOf: (record: ProjectEngagement) => PublicParty | null,
): Promise<PublicEngagementCredit[]> {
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
      const party = partyOf(record);
      if (!party) {
        return null;
      }
      const owner = byPath.get(references[index * 2]?.path ?? "");
      const project = byPath.get(references[index * 2 + 1]?.path ?? "");
      const path = await publicProjectCreditPath(
        database,
        record.ownerId,
        record.projectId,
        "directory",
        owner && project ? [owner, project] : undefined,
      );
      return path
        ? credit(record, party, path, builderOf(owner?.data()).name)
        : null;
    }),
  );
  return credits.filter((value) => value !== null);
}

/** What a person is credited for on other builders' Projects, as the party. */
export async function listPartyCredits(
  builderId: string,
  database: Firestore = adminDb,
): Promise<PublicEngagementCredit[]> {
  const party = await publicParty(database, "builder", builderId);
  if (!party) {
    return [];
  }
  const records = (
    await queryEngagements(database, [["partyId", builderId]])
  ).filter(
    (record) => record.partyKind === "builder" && isPubliclyCredited(record),
  );
  return (await creditsOnDirectoryPaths(database, records, () => party)).sort(
    (a, b) => b.creditedAt.localeCompare(a.creditedAt),
  );
}

export async function listProjectCredits(
  project: ProjectReference,
  database: Firestore = adminDb,
): Promise<PublicEngagementCredit[]> {
  // The Project page already admitted this reader, including link tokens.
  const path = await publicProjectCreditPath(
    database,
    project.ownerId,
    project.projectId,
    "admitted-project",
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
  const partyOf = partyReader(database);
  const credits = await Promise.all(
    records.map(async (record) => {
      const party = await partyOf(record.partyKind, record.partyId);
      return party ? credit(record, party, path) : null;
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
    ? projectCreditSourceSchema.safeParse(resolved.snapshot.data())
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
 * Credits on a person's own Projects, from Organizations and from people:
 * the top rung of the proof ladder. Callers pass only Projects this reader
 * can already see on the profile (the profile resolver applies link tokens
 * and page presence). Each credit is then rechecked exactly as on the Project
 * page: both sides opted in, the credited state reached, the party public,
 * and the Project public with an active owner. Link-only Projects carry no
 * credit.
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
  const paths = new Map<string, Promise<PublicCreditProject | null>>();
  const partyOf = partyReader(database);
  const credits = await Promise.all(
    records.map(async (record) => {
      const projectKey = `${record.ownerId}/${record.projectId}`;
      if (!paths.has(projectKey)) {
        paths.set(
          projectKey,
          publicProjectCreditPath(
            database,
            record.ownerId,
            record.projectId,
            "admitted-project",
          ),
        );
      }
      const [path, party] = await Promise.all([
        paths.get(projectKey),
        partyOf(record.partyKind, record.partyId),
      ]);
      return path && party
        ? credit(record, party, {
            ...path,
            path: admittedPaths.get(projectKey) ?? path.path,
          })
        : null;
    }),
  );
  return credits
    .filter((value) => value !== null)
    .sort((a, b) => b.creditedAt.localeCompare(a.creditedAt));
}

/**
 * What a person's own Profile says both sides kept: credits on their own
 * Projects and credits where they are the party. Read for the owner, so a
 * Project or party that is not public still counts; the credit's signers are
 * the same two the public reads require.
 */
export async function listOwnCredits(
  builderId: string,
  database: Firestore = adminDb,
): Promise<{
  onProjects: PublicEngagementCredit[];
  asParty: PublicEngagementCredit[];
}> {
  const [owned, party] = await Promise.all([
    listOwnedEngagements(builderId, database),
    listPartyEngagements(builderId, database),
  ]);
  const read = (views: readonly EngagementView[]) =>
    views
      .filter(isPubliclyCredited)
      .map(
        (view): PublicEngagementCredit => ({
          id: view.id,
          builderName: view.viewer === "party" ? view.counterpart.name : null,
          role: view.role,
          label: engagementRoleLabels[view.role],
          partyLabel: engagementPartyRoleLabels[view.role],
          party: {
            kind: view.partyKind,
            id: view.partyId,
            name: view.viewer === "project" ? view.counterpart.name : "You",
            path: view.viewer === "project" ? view.counterpart.path : null,
          },
          projectTitle: view.projectTitle,
          projectPath: view.projectPath,
          creditedAt: creditedAt(view),
        }),
      )
      .sort((a, b) => b.creditedAt.localeCompare(a.creditedAt));
  return { onProjects: read(owned), asParty: read(party) };
}

/** A builder by handle, only while their profile is public and pages are open. */
async function publicBuilderByHandle(database: Firestore, handle: string) {
  if (!publicProfilesOpen()) {
    return null;
  }
  const found = await database
    .collection("builders")
    .where("handle", "==", handle.replace(/^@/u, ""))
    .limit(1)
    .get();
  const owner = found.docs[0];
  return owner &&
    !isBuilderAccountDisabled(owner.data()) &&
    publicCreditOwnerIsPublic(owner.data())
    ? owner
    : null;
}

/**
 * The credits both sides kept on one public Project, for readers that arrive
 * by handle and Project reference (agents). Same gates as the Project page:
 * pages open, the owner's profile public, the Project public, the party
 * public.
 */
export async function listPublicProjectCredits(
  handle: string,
  projectRef: string,
  database: Firestore = adminDb,
): Promise<PublicEngagementCredit[]> {
  return (await publicBuilderByHandle(database, handle))
    ? listProjectCreditsForHandle(handle, projectRef, database)
    : [];
}

/**
 * What a public builder's page says about taking part: credits on their own
 * public Projects, and what they are credited for on others'. Both read
 * exactly as the page reads them.
 */
export async function listPublicBuilderCredits(
  handle: string,
  database: Firestore = adminDb,
): Promise<{
  onProjects: PublicEngagementCredit[];
  asParty: PublicEngagementCredit[];
}> {
  const owner = await publicBuilderByHandle(database, handle);
  if (!owner) {
    return { onProjects: [], asParty: [] };
  }
  const records = (
    await queryEngagements(database, [["ownerId", owner.id]])
  ).filter(isPubliclyCredited);
  const partyOf = partyReader(database);
  const onProjects = (
    await Promise.all(
      records.map(async (record) => {
        const [path, party] = await Promise.all([
          publicProjectCreditPath(
            database,
            record.ownerId,
            record.projectId,
            "admitted-project",
          ),
          partyOf(record.partyKind, record.partyId),
        ]);
        return path && party ? credit(record, party, path) : null;
      }),
    )
  )
    .filter((value) => value !== null)
    .sort((a, b) => b.creditedAt.localeCompare(a.creditedAt));
  return { onProjects, asParty: await listPartyCredits(owner.id, database) };
}
