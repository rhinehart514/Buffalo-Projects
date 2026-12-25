import "server-only";

import { createHash, randomUUID } from "node:crypto";

import {
  FieldValue,
  type Firestore,
  type Transaction,
} from "firebase-admin/firestore";
import { z } from "zod";

import {
  agentChangeKinds,
  type AgentChangeKind,
  type AgentJobs,
  type Opening,
  type RoleSync,
} from "./agentPostingContracts";
import { invalidateOrganizationProjection } from "./invalidation";
import { OrganizationTeamError, requireVerified } from "./managementErrors";
import { readApply } from "./offeringInput";
import { publishedFieldsOf } from "./offerings";
import { readOrganizationAuthority } from "./transactionAuthority";

import { isEmployerNameOptedOut } from "@/jobs/employerOptOuts";
import { postedJobPath } from "@/jobs/jobSlugs";
import { publicPageUrl } from "@/lib/publicPages";
import {
  adjustmentAnswer,
  adjustmentDocumentId,
  adjustmentSchema,
  answeredByValue,
  type OrganizationAdjustment,
} from "@/organizationRecord/adjustmentContracts";
import type {
  OrganizationGrantV1,
  OrganizationRecordV1,
} from "@/organizationRecord/contracts";
import {
  offeringFieldsSchema,
  offeringSchema,
  type OrganizationOffering,
} from "@/organizationRecord/offeringContracts";
import { isPublicOrganization } from "@/organizationRecord/policy";
import {
  isListed,
  postedJobRecordId,
  postedJobs,
} from "@/organizationRecord/postedJobs";
import { publishedOffering } from "@/organizationRecord/publishedOfferings";
import { ORGANIZATIONS_COLLECTION } from "@/organizationRecord/storagePaths";
import { adminDb } from "@/services/firebaseAdmin";
import type { NetworkSubject } from "@/services/http/networkAuth";
import { DAY_MS } from "@/time/duration";

/**
 * A standing permission: a person on an Organization's team lets one of their
 * agents post, change and close its jobs without a click each time. Only a
 * signed-in person turns it on. It is checked again, inside the write, on
 * every change: the person's grant, their place on the team, and the key.
 * Every change keeps what was there before, so the team can undo it.
 *
 * organizationsV2/{id}/agentPosting/{keyId}   the switches that are on
 * organizationsV2/{id}/agentChanges/{id}      what agents changed
 * organizationsV2/{id}/agentSyncs/{hash}      answers, for a repeated call
 * agentPostingPeople/{uid}                    where an account is named in
 *                                             these, so deletion finds it
 */

/** Off until AGENT_JOB_POSTING_OPEN=1: no switch, no tool, no route. */
export function agentJobPostingOpen(): boolean {
  return process.env["AGENT_JOB_POSTING_OPEN"] === "1";
}

const SWITCHES = "agentPosting";
const CHANGES = "agentChanges";
const SYNCS = "agentSyncs";
const PEOPLE = "agentPostingPeople";
/** Read and written by every sync, so two at once take turns. */
const SYNC_TURN = "turn";
const CHANGES_SHOWN = 20;
/** A live job the employer lists again is re-confirmed at most this often. */
const CONFIRM_AFTER_MS = 7 * DAY_MS;

/** Who an agent key is and where its person stands, read inside the write. */
export type PostingHolder = (
  transaction: Transaction,
  organizationId: string,
  holderId: string,
  keyId: string,
) => Promise<{
  readonly name: string;
  /** The place on the team it was turned on from; leaving changes it. */
  readonly teamStamp: string | null;
} | null>;

/** The agent asking: its key and the person who holds it. */
export interface PostingAgent {
  readonly keyId: string;
  readonly holderId: string;
}

/**
 * Notes that this Organization's records name an account. Deletion reads it,
 * so it reaches them whatever became of the person's grant.
 */
function noteNamed(
  tx: Transaction,
  db: Firestore,
  uid: string,
  organizationId: string,
) {
  tx.set(
    db.collection(PEOPLE).doc(uid),
    { organizationIds: FieldValue.arrayUnion(organizationId) },
    { merge: true },
  );
}

const switchSchema = z.object({
  keyId: z.string(),
  holderId: z.string(),
  agentName: z.string(),
  onAt: z.string(),
  /** The grant and team place it was turned on from; either changing ends it. */
  stamp: z.string(),
});

const changeSchema = z.object({
  id: z.string(),
  at: z.string(),
  keyId: z.string(),
  holderId: z.string(),
  agentName: z.string(),
  offeringId: z.string(),
  title: z.string(),
  kind: z.enum(agentChangeKinds),
  /** The job as it was; null when the agent made it. */
  before: offeringSchema.nullable(),
  beforeAdjustment: adjustmentSchema.nullable(),
  /** What it left behind: a revision, 0 for removed, null for untouched. */
  offeringRevision: z.number().int().nullable(),
  adjustmentRevision: z.number().int().nullable(),
  undoneAt: z.string().nullable(),
  undoneBy: z.string().nullable(),
});
type AgentChange = z.infer<typeof changeSchema>;

export interface SyncedJob {
  readonly id: string;
  readonly title: string;
  readonly link: string;
  /** Which fields differ, on a changed job. */
  readonly fields?: readonly string[];
}

export interface RoleSyncResult {
  /** false: nothing at all changed, and message says why. */
  readonly applied: boolean;
  /** true: this idempotencyKey was already applied; nothing changed again. */
  readonly replayed: boolean;
  readonly organizationId: string;
  readonly page: string;
  readonly posted: readonly SyncedJob[];
  readonly changed: readonly SyncedJob[];
  readonly reopened: readonly SyncedJob[];
  readonly filled: readonly SyncedJob[];
  readonly closed: readonly SyncedJob[];
  /** Live jobs this list confirmed are still open. */
  readonly confirmed: readonly SyncedJob[];
  readonly unchanged: number;
  readonly refused: readonly { readonly job: string; readonly why: string }[];
  /** Listed, but someone took them down: they stay down, with what to do. */
  readonly stayedDown: readonly {
    readonly id: string;
    readonly title: string;
    readonly why: string;
  }[];
  /** Open jobs left up although the list didn't name them. */
  readonly kept: readonly { readonly job: string; readonly why: string }[];
  readonly message: string;
}

const syncedSchema = z.object({
  id: z.string(),
  title: z.string(),
  link: z.string(),
  fields: z.array(z.string()).optional(),
});
const reasonSchema = z.object({ job: z.string(), why: z.string() });
const resultSchema = z.object({
  applied: z.boolean(),
  replayed: z.boolean(),
  organizationId: z.string(),
  page: z.string(),
  posted: z.array(syncedSchema),
  changed: z.array(syncedSchema),
  reopened: z.array(syncedSchema),
  filled: z.array(syncedSchema),
  closed: z.array(syncedSchema),
  confirmed: z.array(syncedSchema),
  unchanged: z.number(),
  refused: z.array(reasonSchema),
  stayedDown: z.array(
    z.object({ id: z.string(), title: z.string(), why: z.string() }),
  ),
  kept: z.array(reasonSchema),
  message: z.string(),
});

const storedSyncSchema = z.object({
  holderId: z.string(),
  keyId: z.string(),
  hash: z.string(),
  at: z.string(),
  result: resultSchema,
});

const sha256 = (value: string) =>
  createHash("sha256").update(value).digest("hex");

const same = (left: string, right: string) =>
  left.trim().toLowerCase() === right.trim().toLowerCase();

const COMPARED = [
  "title",
  "description",
  "pay",
  "payException",
  "location",
  "url",
  "applyEmail",
  "applyPhone",
] as const;

/** A job as the team last published it, or its draft. */
const viewOf = (offering: OrganizationOffering) =>
  publishedOffering(offering) ?? {
    ...offering,
    ...offering.publishedFields,
  };

type Built =
  | { readonly fields: z.infer<typeof offeringFieldsSchema> }
  | { readonly why: string };

/** The opening's words over the job's own; what neither says is refused. */
function fieldsFor(
  opening: Opening,
  current: OrganizationOffering | null,
): Built {
  const now = current ? viewOf(current) : null;
  const apply = opening.apply ? readApply(opening.apply) : null;
  if (opening.apply && !apply) {
    return { why: "apply must be a link, an email or a phone number" };
  }
  if (opening.pay && opening.underFourPeople) {
    return { why: "give pay, or underFourPeople, not both" };
  }
  const pay = opening.underFourPeople
    ? null
    : (opening.pay ?? now?.pay ?? null);
  if (opening.pay && !/\d/u.test(opening.pay)) {
    return { why: "pay needs the figure the employer states" };
  }
  const payException = opening.pay
    ? null
    : opening.underFourPeople
      ? ("under_four_employees" as const)
      : (now?.payException ?? null);
  if (!pay && !payException) {
    return {
      why: "it states no pay: give pay as the employer states it, or underFourPeople if the employer says so",
    };
  }
  const parsed = offeringFieldsSchema.safeParse({
    // Matched by its title, a job keeps the title as it was written.
    title: (opening.id ? opening.title : now?.title) ?? opening.title ?? "",
    kind: "job",
    description: opening.description ?? now?.description ?? "",
    audience: now?.audience ?? "",
    action: now?.action ?? "Apply",
    url: apply ? apply.url : (now?.url ?? null),
    applyEmail: apply ? apply.applyEmail : (now?.applyEmail ?? null),
    applyPhone: apply ? apply.applyPhone : (now?.applyPhone ?? null),
    deadline: now?.deadline ?? null,
    maintainerId: now?.maintainerId ?? null,
    pay,
    payException,
    location: opening.location ?? now?.location ?? null,
  });
  if (!parsed.success) {
    const missing = new Set(
      parsed.error.issues.map((issue) => {
        const field = String(issue.path[0]);
        return field === "url" || field.startsWith("apply") ? "apply" : field;
      }),
    );
    return { why: `missing or unreadable: ${[...missing].join(", ")}` };
  }
  return { fields: parsed.data };
}

/** The job an opening means: by id, or by title, narrowed by place. */
function matchJob(
  opening: Opening,
  tiers: readonly (readonly OrganizationOffering[])[],
): { job: OrganizationOffering | null } | { why: string } {
  if (opening.id) {
    const job = tiers.flat().find(({ id }) => id === opening.id);
    return job ? { job } : { why: "no job here has that id" };
  }
  if (!opening.title) {
    return { why: "it has no id and no title" };
  }
  for (const [index, tier] of tiers.entries()) {
    let found = tier.filter((job) =>
      same(viewOf(job).title, opening.title ?? ""),
    );
    if (found.length > 1 && opening.location) {
      found = found.filter((job) =>
        same(viewOf(job).location ?? "", opening.location ?? ""),
      );
    }
    // Two open jobs under one name: taking either would be a guess.
    if (found.length > 1 && index === 0) {
      return { why: "more than one open job has this title: pass its id" };
    }
    const newest = [...found].sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt),
    )[0];
    if (newest) {
      return { job: newest };
    }
  }
  return { job: null };
}

export function createAgentPosting(
  holder: PostingHolder,
  db: Firestore = adminDb,
) {
  function root(organizationId: string) {
    if (!organizationId || organizationId.includes("/")) {
      throw new OrganizationTeamError("Organization unavailable.", 404);
    }
    return db.collection(ORGANIZATIONS_COLLECTION).doc(organizationId);
  }

  /**
   * A grant revoked and given back, or a place on the team left and retaken,
   * is new access: the switch turned on under the old one is off.
   */
  const stampOf = (grant: OrganizationGrantV1, teamStamp: string | null) =>
    [grant.id, grant.revision, grant.updatedAt, teamStamp ?? ""].join(" ");

  /** The person's grant on a public Organization that lists jobs here. */
  async function authorize(
    tx: Transaction,
    organizationId: string,
    uid: string,
  ): Promise<{
    organization: OrganizationRecordV1;
    grant: OrganizationGrantV1;
  }> {
    const { organization, decision } = await readOrganizationAuthority(
      tx,
      db,
      organizationId,
      { subjectId: uid, kind: "person" },
      "publish",
    );
    if (!organization || !decision.allowed || !decision.grant) {
      throw new OrganizationTeamError("Organization unavailable.", 404);
    }
    return { organization, grant: decision.grant };
  }

  function refuseUnlisted(organization: OrganizationRecordV1) {
    if (!isPublicOrganization(organization)) {
      throw new OrganizationTeamError("The organization isn’t public.", 422);
    }
    if (
      [organization.displayName, ...organization.aliases].some(
        isEmployerNameOptedOut,
      )
    ) {
      throw new OrganizationTeamError(
        "This employer asked us not to list its jobs.",
        403,
      );
    }
  }

  /** The switch, if it is on and everything it stands on still holds. */
  async function liveSwitch(
    tx: Transaction,
    organizationId: string,
    agent: PostingAgent,
  ) {
    const stored = switchSchema.safeParse(
      (
        await tx.get(root(organizationId).collection(SWITCHES).doc(agent.keyId))
      ).data(),
    ).data;
    if (!stored || stored.holderId !== agent.holderId) {
      return null;
    }
    const { decision } = await readOrganizationAuthority(
      tx,
      db,
      organizationId,
      { subjectId: agent.holderId, kind: "person" },
      "publish",
    );
    const now = await holder(tx, organizationId, agent.holderId, agent.keyId);
    return decision.allowed &&
      decision.grant &&
      now &&
      stampOf(decision.grant, now.teamStamp) === stored.stamp
      ? { ...stored, agentName: now.name }
      : null;
  }

  /** Whether this agent may keep this Organization's jobs, right now. */
  async function mayPost(
    organizationId: string,
    agent: PostingAgent,
  ): Promise<boolean> {
    return db.runTransaction(
      async (tx) => Boolean(await liveSwitch(tx, organizationId, agent)),
      { readOnly: true },
    );
  }

  /** A person's own act, on their page. Keys never reach this. */
  async function turn(
    organizationId: string,
    person: NetworkSubject,
    keyId: string,
    on: boolean,
    now = new Date(),
  ): Promise<void> {
    if (!keyId || keyId.includes("/")) {
      throw new OrganizationTeamError("That agent is unavailable.", 404);
    }
    if (on) {
      requireVerified(person);
    }
    const target = root(organizationId).collection(SWITCHES).doc(keyId);
    await db.runTransaction(async (tx) => {
      const { organization, grant } = await authorize(
        tx,
        organizationId,
        person.uid,
      );
      if (!on) {
        // Anyone on the team can stop any agent.
        tx.delete(target);
        return;
      }
      refuseUnlisted(organization);
      const held = await holder(tx, organizationId, person.uid, keyId);
      if (!held) {
        throw new OrganizationTeamError(
          "That agent can’t do this. It must be yours, switched on, reach all your projects, and you must be on the team.",
          403,
        );
      }
      noteNamed(tx, db, person.uid, organizationId);
      tx.set(
        target,
        switchSchema.parse({
          keyId,
          holderId: person.uid,
          agentName: held.name,
          onAt: now.toISOString(),
          stamp: stampOf(grant, held.teamStamp),
        }),
      );
    });
  }

  /** What the team's page shows: whose agents are on, and what they changed. */
  async function view(
    organizationId: string,
    person: NetworkSubject,
    own: readonly { readonly keyId: string; readonly name: string }[],
  ): Promise<AgentJobs> {
    const [stored, changes] = await Promise.all([
      root(organizationId).collection(SWITCHES).get(),
      root(organizationId)
        .collection(CHANGES)
        .orderBy("at", "desc")
        .limit(CHANGES_SHOWN)
        .get(),
    ]);
    const switches = stored.docs.flatMap((doc) => {
      const parsed = switchSchema.safeParse(doc.data());
      return parsed.success ? [parsed.data] : [];
    });
    const live = await Promise.all(
      switches.map(async (entry) =>
        (await mayPost(organizationId, entry)) ? entry : null,
      ),
    );
    const on = new Map(
      live.flatMap((entry) => (entry ? [[entry.keyId, entry] as const] : [])),
    );
    return {
      agents: [
        ...own.map(({ keyId, name }) => ({
          keyId,
          name,
          on: on.has(keyId),
          mine: true,
        })),
        ...[...on.values()]
          .filter((entry) => entry.holderId !== person.uid)
          .map(({ keyId, agentName }) => ({
            keyId,
            name: agentName,
            on: true,
            mine: false,
          })),
      ],
      changes: changes.docs.flatMap((doc) => {
        const parsed = changeSchema.safeParse(doc.data());
        if (!parsed.success) {
          return [];
        }
        const { id, title, kind, agentName, at, undoneAt } = parsed.data;
        return [{ id, title, kind, agentName, at, undone: undoneAt !== null }];
      }),
    };
  }

  /** Puts one change back, unless someone has changed the job since. */
  async function undo(
    organizationId: string,
    person: NetworkSubject,
    changeId: string,
    now = new Date(),
  ): Promise<void> {
    requireVerified(person);
    if (!changeId || changeId.includes("/")) {
      throw new OrganizationTeamError("That change is unavailable.", 404);
    }
    const base = root(organizationId);
    const organization = await db.runTransaction(async (tx) => {
      const { organization: found } = await authorize(
        tx,
        organizationId,
        person.uid,
      );
      const ref = base.collection(CHANGES).doc(changeId);
      const change = changeSchema.safeParse((await tx.get(ref)).data()).data;
      if (!change) {
        throw new OrganizationTeamError("That change is unavailable.", 404);
      }
      if (change.undoneAt) {
        return found;
      }
      const offeringRef = base.collection("offerings").doc(change.offeringId);
      const adjustmentRef = base
        .collection("adjustments")
        .doc(
          adjustmentDocumentId(
            "jobs.opening",
            postedJobRecordId(organizationId, change.offeringId),
          ),
        );
      const [offeringDoc, adjustmentDoc] = [
        await tx.get(offeringRef),
        await tx.get(adjustmentRef),
      ];
      const offering = offeringSchema.safeParse(offeringDoc.data()).data;
      const adjustment = adjustmentSchema.safeParse(adjustmentDoc.data()).data;
      const moved =
        !offering ||
        (change.offeringRevision !== null &&
          offering.revision !== change.offeringRevision) ||
        (change.adjustmentRevision !== null &&
          (adjustment?.revision ?? 0) !== change.adjustmentRevision);
      if (moved) {
        throw new OrganizationTeamError(
          "This job changed since. Edit it instead.",
          409,
        );
      }
      const at = now.toISOString();
      if (change.offeringRevision !== null) {
        tx.set(
          offeringRef,
          offeringSchema.parse({
            ...(change.before ?? { ...offering, state: "closed" }),
            revision: offering.revision + 1,
            updatedAt: at,
            clicks: offering.clicks,
          }),
        );
      }
      if (change.adjustmentRevision !== null) {
        if (change.beforeAdjustment) {
          tx.set(adjustmentRef, {
            ...change.beforeAdjustment,
            revision: (adjustment?.revision ?? 0) + 1,
          });
        } else {
          tx.delete(adjustmentRef);
        }
      }
      noteNamed(tx, db, person.uid, organizationId);
      tx.update(ref, { undoneAt: at, undoneBy: person.uid });
      return found;
    });
    invalidateOrganizationProjection(organization);
  }

  /**
   * Makes the Organization's posted jobs match the employer's whole list, in
   * one transaction. Jobs read from the employer's own site are left alone.
   */
  async function sync(
    organizationId: string,
    agent: PostingAgent,
    request: RoleSync,
    now = new Date(),
  ): Promise<RoleSyncResult> {
    const base = root(organizationId);
    const syncRef = base
      .collection(SYNCS)
      .doc(sha256(`${agent.keyId}\n${request.idempotencyKey}`));
    const turnRef = base.collection(SYNCS).doc(SYNC_TURN);
    const hash = sha256(
      JSON.stringify([
        request.openings,
        request.filled ?? [],
        request.allowLargeDrop ?? false,
      ]),
    );
    const at = now.toISOString();
    const outcome = await db.runTransaction(async (tx) => {
      const { organization } = await authorize(
        tx,
        organizationId,
        agent.holderId,
      );
      const on = await liveSwitch(tx, organizationId, agent);
      if (!on) {
        throw new OrganizationTeamError(
          `Your person hasn’t let this agent change jobs here, or has turned it off. Only they can, signed in, at ${publicPageUrl(`/organizations/${organization.slug}`)}.`,
          403,
        );
      }
      refuseUnlisted(organization);
      const earlier = storedSyncSchema.safeParse(
        (await tx.get(syncRef)).data(),
      ).data;
      if (earlier) {
        if (earlier.hash !== hash) {
          throw new OrganizationTeamError(
            "This idempotencyKey was used for a different list. Use a new one.",
            409,
          );
        }
        return {
          organization: null,
          result: { ...earlier.result, replayed: true },
        };
      }
      await tx.get(turnRef);
      const offerings = (await tx.get(base.collection("offerings"))).docs
        .flatMap((doc) => {
          const parsed = offeringSchema.safeParse(doc.data());
          return parsed.success ? [parsed.data] : [];
        })
        .filter((offering) => offering.kind === "job");
      const adjustments = new Map(
        (await tx.get(base.collection("adjustments"))).docs.flatMap((doc) => {
          const parsed = adjustmentSchema.safeParse(doc.data());
          return parsed.success ? [[doc.id, parsed.data] as const] : [];
        }),
      );
      const standings = new Map(
        postedJobs(
          organizationId,
          offerings,
          [...adjustments.values()],
          now.getTime(),
        ).map((job) => [job.offering.id, job]),
      );
      const open = offerings.filter((offering) => {
        const job = standings.get(offering.id);
        return job ? isListed(job) : false;
      });
      const openIds = new Set(open.map(({ id }) => id));
      const drafts = offerings.filter(
        (offering) => offering.state === "draft" && !offering.publishedAt,
      );
      const off = offerings.filter(
        (offering) => !openIds.has(offering.id) && !drafts.includes(offering),
      );
      const tiers = [open, off, drafts];
      const nameOf = (offering: OrganizationOffering) => viewOf(offering).title;
      const linkTo = (offering: OrganizationOffering) =>
        publicPageUrl(postedJobPath(organization, offering));

      const result = {
        posted: [] as SyncedJob[],
        changed: [] as SyncedJob[],
        reopened: [] as SyncedJob[],
        filled: [] as SyncedJob[],
        closed: [] as SyncedJob[],
        confirmed: [] as SyncedJob[],
        unchanged: 0,
        refused: [] as { job: string; why: string }[],
        stayedDown: [] as { id: string; title: string; why: string }[],
        kept: [] as { job: string; why: string }[],
      };
      const writes: Array<() => void> = [];
      const named = new Set<string>();
      /** A refused opening that may be an open job under another name. */
      let unplaced = false;

      const adjustmentRefOf = (offeringId: string) => {
        const id = adjustmentDocumentId(
          "jobs.opening",
          postedJobRecordId(organizationId, offeringId),
        );
        return {
          ref: base.collection("adjustments").doc(id),
          current: adjustments.get(id) ?? null,
        };
      };
      const record = (
        kind: AgentChangeKind,
        offering: Pick<OrganizationOffering, "id" | "title">,
        before: OrganizationOffering | null,
        beforeAdjustment: OrganizationAdjustment | null,
        revisions: Pick<AgentChange, "offeringRevision" | "adjustmentRevision">,
      ) => {
        const id = randomUUID();
        const change = changeSchema.parse({
          id,
          at,
          keyId: agent.keyId,
          holderId: agent.holderId,
          agentName: on.agentName,
          offeringId: offering.id,
          title: offering.title,
          kind,
          before,
          beforeAdjustment,
          ...revisions,
          undoneAt: null,
          undoneBy: null,
        });
        writes.push(() => tx.set(base.collection(CHANGES).doc(id), change));
        // Whoever said what an Undo would put back is named in it.
        const said = beforeAdjustment?.updatedBy;
        if (said && !said.includes(":") && said !== agent.holderId) {
          writes.push(() => noteNamed(tx, db, said, organizationId));
        }
      };
      /** The employer's one answer about a job, as the page's buttons give it. */
      const answer = (
        kind: "filled" | "confirmed",
        offering: OrganizationOffering,
      ) => {
        const { ref, current } = adjustmentRefOf(offering.id);
        const next = adjustmentSchema.parse({
          closed: kind === "filled",
          pay: current?.pay ?? null,
          location: current?.location ?? null,
          note: current?.note ?? null,
          answer: kind === "filled" ? "filled" : "still_hiring",
          answeredAt: at,
          answeredBy: answeredByValue({ kind: "team", uid: agent.holderId }),
          label: nameOf(offering),
          organizationId,
          recordType: "jobs.opening",
          recordId: postedJobRecordId(organizationId, offering.id),
          updatedBy: agent.holderId,
          updatedAt: at,
          revision: (current?.revision ?? 0) + 1,
        });
        writes.push(() => tx.set(ref, next));
        record(
          kind,
          { id: offering.id, title: nameOf(offering) },
          null,
          current,
          { offeringRevision: null, adjustmentRevision: next.revision },
        );
        result[kind].push({
          id: offering.id,
          title: nameOf(offering),
          link: linkTo(offering),
        });
      };
      const publish = (
        kind: "posted" | "changed" | "reopened",
        current: OrganizationOffering | null,
        fields: z.infer<typeof offeringFieldsSchema>,
        differs: readonly string[],
      ) => {
        const id = current?.id ?? randomUUID();
        const draft = offeringSchema.parse({
          ...current,
          ...fields,
          id,
          organizationId,
          state: "published",
          revision: (current?.revision ?? 0) + 1,
          createdAt: current?.createdAt ?? at,
          updatedAt: at,
          publishedAt: at,
          clicks: current?.clicks ?? 0,
          askedAt: null,
        });
        const next = offeringSchema.parse({
          ...draft,
          publishedFields: publishedFieldsOf(draft),
        });
        writes.push(() => tx.set(base.collection("offerings").doc(id), next));
        // Posting it again takes back an old "Filled".
        const { ref, current: said } = adjustmentRefOf(id);
        if (said) {
          writes.push(() => tx.delete(ref));
        }
        record(kind, next, current, said, {
          offeringRevision: next.revision,
          adjustmentRevision: said ? 0 : null,
        });
        const done = { id, title: next.title, link: linkTo(next) };
        result[kind].push(
          kind === "changed" ? { ...done, fields: differs } : done,
        );
      };

      const onPage = publicPageUrl(`/organizations/${organization.slug}`);
      /**
       * Why this list may not put a job back up, or null when it may. Only a
       * job this agent closed by leaving it off, and nobody touched since, is
       * its to reopen. A person's takedown outlasts an agent's older list.
       */
      async function heldDown(
        offering: OrganizationOffering,
      ): Promise<string | null> {
        const draft = drafts.includes(offering);
        if (openIds.has(offering.id)) {
          return null;
        }
        const history = (
          await tx.get(
            base.collection(CHANGES).where("offeringId", "==", offering.id),
          )
        ).docs.flatMap((doc) => {
          const parsed = changeSchema.safeParse(doc.data());
          return parsed.success ? [parsed.data] : [];
        });
        if (draft) {
          return history.some(
            (change) => change.kind === "posted" && change.undoneAt !== null,
          )
            ? `your team undid its posting. If it is open, a person can press Post it on it at ${onPage}.`
            : null;
        }
        const { current: said } = adjustmentRefOf(offering.id);
        if (said && adjustmentAnswer(said)?.answer === "filled") {
          return `it was marked filled. If it is open again, a person can press Still hiring on it at ${onPage}.`;
        }
        if (offering.state !== "closed") {
          return `nobody said it was still open, so it came down. A person can press Still hiring on it at ${onPage}.`;
        }
        return history.some(
          (change) =>
            change.kind === "closed" &&
            change.keyId === agent.keyId &&
            change.undoneAt === null &&
            change.offeringRevision === offering.revision,
        )
          ? null
          : `it was taken down. If it is open again, a person can choose Edit on it, then Post it, at ${onPage}.`;
      }

      const titles = new Set<string>();
      for (const [index, opening] of request.openings.entries()) {
        const label = opening.title ?? opening.id ?? `opening ${index + 1}`;
        const match = matchJob(opening, tiers);
        if ("why" in match) {
          result.refused.push({ job: label, why: match.why });
          unplaced = true;
          continue;
        }
        const current = match.job;
        const key = current
          ? current.id
          : `${opening.title}\n${opening.location ?? ""}`.toLowerCase();
        if (current ? named.has(current.id) : titles.has(key)) {
          result.refused.push({ job: label, why: "it is in the list twice" });
          continue;
        }
        titles.add(key);
        if (current) {
          named.add(current.id);
          const why = await heldDown(current);
          if (why) {
            result.stayedDown.push({
              id: current.id,
              title: nameOf(current),
              why,
            });
            continue;
          }
        }
        const built = fieldsFor(opening, current);
        if ("why" in built) {
          // A job it names stays exactly as it is.
          result.refused.push({ job: label, why: built.why });
          unplaced ||= !current;
          continue;
        }
        const { fields } = built;
        if (fields.deadline && Date.parse(fields.deadline) <= now.getTime()) {
          result.refused.push({ job: label, why: "its deadline has passed" });
          continue;
        }
        if (!current) {
          publish("posted", null, fields, []);
          continue;
        }
        const before = viewOf(current);
        const differs = COMPARED.filter(
          (field) => (before[field] ?? null) !== (fields[field] ?? null),
        );
        const job = standings.get(current.id);
        if (drafts.includes(current)) {
          publish("posted", current, fields, differs);
        } else if (!openIds.has(current.id)) {
          publish("reopened", current, fields, differs);
        } else if (differs.length > 0) {
          publish("changed", current, fields, differs);
        } else if (
          job &&
          (job.standing.state === "asked" ||
            (job.standing.state === "live" &&
              now.getTime() - Date.parse(job.standing.confirmedAt) >=
                CONFIRM_AFTER_MS))
        ) {
          answer("confirmed", current);
        } else {
          result.unchanged += 1;
        }
      }

      for (const said of request.filled ?? []) {
        const match = matchJob(
          offerings.some(({ id }) => id === said)
            ? { id: said }
            : { title: said },
          [open, off],
        );
        const job = "job" in match ? match.job : null;
        if (!job) {
          result.refused.push({
            job: said,
            why: "why" in match ? match.why : "no posted job matches it",
          });
        } else if (named.has(job.id)) {
          result.refused.push({
            job: said,
            why: "it is also in openings, so it stays open",
          });
        } else {
          named.add(job.id);
          if (openIds.has(job.id)) {
            answer("filled", job);
          } else {
            result.unchanged += 1;
          }
        }
      }

      const missing = open.filter((offering) => !named.has(offering.id));
      if (unplaced) {
        result.kept.push(
          ...missing.map((offering) => ({
            job: nameOf(offering),
            why: "an opening was refused and may be this job: fix it and send the list again",
          })),
        );
      }
      const closing = unplaced ? [] : missing;
      for (const offering of closing) {
        const next = offeringSchema.parse({
          ...offering,
          state: "closed",
          revision: offering.revision + 1,
          updatedAt: at,
        });
        writes.push(() =>
          tx.set(base.collection("offerings").doc(offering.id), next),
        );
        record(
          "closed",
          { id: offering.id, title: nameOf(offering) },
          offering,
          null,
          { offeringRevision: next.revision, adjustmentRevision: null },
        );
        result.closed.push({
          id: offering.id,
          title: nameOf(offering),
          link: linkTo(offering),
        });
      }

      const down = result.closed.length + result.filled.length;
      const head = { replayed: false, organizationId, page: onPage };
      const large =
        down > 0 &&
        (request.openings.length === 0 ||
          (down >= 2 && down * 2 > open.length));
      if (large && !request.allowLargeDrop) {
        return {
          organization: null,
          result: {
            ...head,
            applied: false,
            posted: [],
            changed: [],
            reopened: [],
            filled: [],
            closed: [],
            confirmed: [],
            unchanged: 0,
            refused: result.refused,
            stayedDown: result.stayedDown,
            kept: [],
            message: `Nothing changed. This would take down ${down} of ${open.length} open jobs. Check you sent the whole list; if those jobs really are gone, send it again with allowLargeDrop: true.`,
          },
        };
      }
      const answered: RoleSyncResult = {
        ...head,
        ...result,
        applied: true,
        message:
          result.refused.length + result.stayedDown.length > 0
            ? "Done, except what is in refused and stayedDown. Tell your person why, and never fill a gap yourself."
            : `Done. Your person can see and undo each change at ${onPage}.`,
      };
      for (const write of writes) {
        write();
      }
      tx.set(turnRef, { at });
      tx.set(syncRef, {
        holderId: agent.holderId,
        keyId: agent.keyId,
        hash,
        at,
        result: answered,
      });
      return {
        organization: writes.length > 0 ? organization : null,
        result: answered,
      };
    });
    if (outcome.organization) {
      invalidateOrganizationProjection(outcome.organization);
    }
    return outcome.result;
  }

  return { turn, mayPost, view, undo, sync };
}

/**
 * An account being deleted: its switches and stored answers go, and the
 * change log the team keeps no longer names it or its agent.
 */
export async function forgetAgentPosting(
  db: Firestore,
  uid: string,
  organizationIds: readonly string[],
): Promise<void> {
  const person = db.collection(PEOPLE).doc(uid);
  const noted = z
    .object({ organizationIds: z.array(z.string()) })
    .safeParse((await person.get()).data()).data?.organizationIds;
  for (const id of new Set([...organizationIds, ...(noted ?? [])])) {
    const base = db.collection(ORGANIZATIONS_COLLECTION).doc(id);
    const changes = base.collection(CHANGES);
    const [switches, syncs, made, undone, said] = await Promise.all([
      base.collection(SWITCHES).where("holderId", "==", uid).get(),
      base.collection(SYNCS).where("holderId", "==", uid).get(),
      changes.where("holderId", "==", uid).get(),
      changes.where("undoneBy", "==", uid).get(),
      changes.where("beforeAdjustment.updatedBy", "==", uid).get(),
    ]);
    await Promise.all(
      [...switches.docs, ...syncs.docs].map((doc) => doc.ref.delete()),
    );
    const gone = "deleted-account";
    await Promise.all(
      made.docs.map((doc) =>
        doc.ref.update({
          holderId: gone,
          keyId: gone,
          agentName: "An agent",
        }),
      ),
    );
    await Promise.all(
      undone.docs.map((doc) => doc.ref.update({ undoneBy: gone })),
    );
    await Promise.all(
      said.docs.map((doc) => {
        const before = adjustmentSchema.parse(doc.get("beforeAdjustment"));
        return doc.ref.update({
          beforeAdjustment: {
            ...before,
            updatedBy: gone,
            answeredBy:
              before.answeredBy === `team:${uid}` ? gone : before.answeredBy,
          },
        });
      }),
    );
  }
  await person.delete();
}
