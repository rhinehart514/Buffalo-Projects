import "server-only";
import { randomUUID } from "node:crypto";

import type { Firestore } from "firebase-admin/firestore";
import type { z } from "zod";

import { invalidateOrganizationProjection } from "./invalidation";
import {
  offeringIsPublishable,
  offeringSchema,
  type JobPosting,
  type offeringCommandSchema,
} from "./offeringContracts";
import { isOrganizationGrantActive, isPublicOrganization } from "./policy";
import {
  publishedOffering,
  offeringDeadlinePassed,
} from "./publishedOfferings";
import { organizationFromSnapshot } from "./repository";
import { readOrganizationAuthority } from "./transactionAuthority";

import { postedJobPath } from "@/jobs/jobSlugs";
import type { NetworkSubject } from "@/lib/http/networkAuth";
import { publicPageUrl } from "@/lib/publicPages";
import {
  OrganizationTeamError,
  requireVerified,
} from "@/organizations/managementErrors";
import { ORGANIZATIONS_COLLECTION } from "@/organizations/storagePaths";
import { adminDb } from "@/services/firebaseAdmin";

export function createOrganizationOfferings(db: Firestore = adminDb) {
  function ref(id: string) {
    if (!id || id.includes("/")) {
      throw new OrganizationTeamError("Organization unavailable.", 404);
    }
    return db.collection(ORGANIZATIONS_COLLECTION).doc(id);
  }
  async function list(id: string, subject?: NetworkSubject) {
    const root = ref(id);
    // A read-only transaction keeps one consistent snapshot without taking
    // write locks, so anonymous page views cannot contend with edits.
    return db.runTransaction(
      async (tx) => {
        const authority = subject
          ? await readOrganizationAuthority(
              tx,
              db,
              id,
              { subjectId: subject.uid, kind: "person" },
              "read",
              { requireExistingOrganization: true },
            )
          : null;
        const organization = authority
          ? authority.organization
          : organizationFromSnapshot(await tx.get(root));
        if (!organization || (authority && !authority.decision.allowed)) {
          throw new OrganizationTeamError("Organization unavailable.", 404);
        }
        if (!subject && !isPublicOrganization(organization)) {
          return [];
        }
        const offerings = (await tx.get(root.collection("offerings"))).docs.map(
          (s) => offeringSchema.parse(s.data()),
        );
        return offerings
          .flatMap((offering) => {
            if (subject) {
              return [offering];
            }
            const published = publishedOffering(offering);
            return published && !offeringDeadlinePassed(published, Date.now())
              ? [published]
              : [];
          })
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      },
      { readOnly: true },
    );
  }
  async function mutate(
    id: string,
    subject: NetworkSubject,
    command: z.infer<typeof offeringCommandSchema>,
  ) {
    requireVerified(subject);
    const root = ref(id);
    const offeringId = command.id ?? randomUUID();
    const target = root.collection("offerings").doc(offeringId);
    const result = await db.runTransaction(async (tx) => {
      const { organization, grants, decision } =
        await readOrganizationAuthority(
          tx,
          db,
          id,
          { subjectId: subject.uid, kind: "person" },
          command.action === "save" ? "edit-authored-fields" : "publish",
        );
      if (!organization || !decision.allowed) {
        throw new OrganizationTeamError("Organization unavailable.", 404);
      }
      const snapshot = await tx.get(target);
      const current = snapshot.exists
        ? offeringSchema.parse(snapshot.data())
        : null;
      if ((current?.revision ?? 0) !== command.expectedRevision) {
        throw new OrganizationTeamError(
          "This offering changed. Reload before saving.",
          409,
        );
      }
      if (command.action !== "save" && !current) {
        throw new OrganizationTeamError("Offering unavailable.", 404);
      }
      if (
        command.action === "publish" &&
        (!isPublicOrganization(organization) ||
          (current?.deadline && Date.parse(current.deadline) <= Date.now()))
      ) {
        throw new OrganizationTeamError(
          "The organization must be public and the deadline must be in the future before publishing.",
          422,
        );
      }
      if (
        command.action === "publish" &&
        current &&
        !offeringIsPublishable(current)
      ) {
        throw new OrganizationTeamError(
          "An event needs a start time before it can be published.",
          422,
        );
      }
      if (
        command.action === "save" &&
        command.fields.maintainerId &&
        !grants.some(
          (g) =>
            g.subjectId === command.fields.maintainerId &&
            g.subjectKind === "person" &&
            isOrganizationGrantActive(g),
        )
      ) {
        throw new OrganizationTeamError(
          "Choose a current team member to maintain this offering.",
          400,
        );
      }
      const now = new Date().toISOString();
      const offering = offeringSchema.parse({
        ...current,
        ...(command.action === "save" ? command.fields : {}),
        id: offeringId,
        organizationId: id,
        state:
          command.action === "publish"
            ? "published"
            : command.action === "close"
              ? "closed"
              : current?.state === "closed"
                ? "closed"
                : "draft",
        revision: (current?.revision ?? 0) + 1,
        createdAt: current?.createdAt ?? now,
        updatedAt: now,
        publishedAt:
          command.action === "publish" ? now : (current?.publishedAt ?? null),
        publishedFields:
          command.action === "publish" && current
            ? {
                title: current.title,
                kind: current.kind,
                description: current.description,
                audience: current.audience,
                action: current.action,
                url: current.url,
                deadline: current.deadline,
                maintainerId: current.maintainerId,
                pay: current.pay ?? null,
                payException: current.payException ?? null,
                applyEmail: current.applyEmail ?? null,
                applyPhone: current.applyPhone ?? null,
                location: current.location ?? null,
                startsAt: current.startsAt ?? null,
                endsAt: current.endsAt ?? null,
                venue: current.venue ?? null,
              }
            : (current?.publishedFields ?? null),
        clicks: current?.clicks ?? 0,
      });
      tx.set(target, offering);
      return { organization, offering };
    });
    invalidateOrganizationProjection(result.organization);
    return result.offering;
  }
  /**
   * Publishes a job written elsewhere, once: a repeat finishes a draft an
   * earlier try left, and never reopens one the team has since changed.
   */
  async function post(id: string, subject: NetworkSubject, job: JobPosting) {
    const stored = await ref(id).collection("offerings").doc(job.id).get();
    const existing = stored.exists ? offeringSchema.parse(stored.data()) : null;
    if (existing && (existing.publishedAt || existing.state !== "draft")) {
      return;
    }
    const saved =
      existing ??
      (await mutate(id, subject, {
        action: "save",
        id: job.id,
        expectedRevision: 0,
        fields: job.fields,
      }));
    await mutate(id, subject, {
      action: "publish",
      id: job.id,
      expectedRevision: saved.revision,
    });
  }
  async function follow(id: string, offeringId: string) {
    if (!/^[a-zA-Z0-9-]+$/.test(offeringId)) {
      throw new OrganizationTeamError("Offering unavailable.", 404);
    }
    const root = ref(id);
    const target = root.collection("offerings").doc(offeringId);
    return db.runTransaction(async (tx) => {
      const organization = organizationFromSnapshot(await tx.get(root));
      const snapshot = await tx.get(target);
      if (
        !organization ||
        !isPublicOrganization(organization) ||
        !snapshot.exists
      ) {
        throw new OrganizationTeamError("Offering unavailable.", 404);
      }
      const stored = offeringSchema.parse(snapshot.data());
      const offering = publishedOffering(stored);
      if (!offering || offeringDeadlinePassed(offering, Date.now())) {
        throw new OrganizationTeamError(
          "This offering is no longer available.",
          410,
        );
      }
      tx.update(target, { clicks: offering.clicks + 1 });
      // People apply to a job with no link by email or phone; its page says how.
      return (
        offering.url ??
        (offering.kind === "job"
          ? publicPageUrl(postedJobPath(organization, offering))
          : null)
      );
    });
  }
  return { list, mutate, post, follow };
}
