import "server-only";

import type { Firestore } from "firebase-admin/firestore";

import { invalidateOrganizationProjection } from "./invalidation";
import { readOrganizationAuthority } from "./transactionAuthority";

import {
  adjustmentDocumentId,
  adjustmentIsEmpty,
  adjustmentSchema,
  answeredByValue,
  NO_ROLE_ANSWER,
  type AdjustmentCommand,
  type OrganizationAdjustment,
  type RoleAnswerer,
} from "@/organizationRecord/adjustmentContracts";
import type { EmployerAnswer } from "@/organizationRecord/employerAnswer";
import { ORGANIZATIONS_COLLECTION } from "@/organizationRecord/storagePaths";
import {
  OrganizationTeamError,
  requireVerified,
} from "@/organizations/managementErrors";
import { adminDb } from "@/services/firebaseAdmin";
import type { NetworkSubject } from "@/services/http/networkAuth";
import { DAY_MS } from "@/time/duration";

/** Within this long, a repeated answer from the same signer is the same answer. */
const RESTATED_AFTER_MS = DAY_MS;

// organizationsV2/{organizationId}/adjustments/{recordType}:{recordId}

/**
 * An Organization's corrections to the roles and events sources list for it.
 * Reading is public: a correction is something the Organization said in
 * public about its own record. Writing needs a grant that may edit the
 * Organization's authored fields.
 */
export function createOrganizationAdjustments(db: Firestore = adminDb) {
  function collection(organizationId: string) {
    if (!organizationId || organizationId.includes("/")) {
      throw new OrganizationTeamError("Organization unavailable.", 404);
    }
    return db
      .collection(ORGANIZATIONS_COLLECTION)
      .doc(organizationId)
      .collection("adjustments");
  }

  /** Every adjustment one Organization has made. */
  async function list(
    organizationId: string,
  ): Promise<OrganizationAdjustment[]> {
    const snapshot = await collection(organizationId).get();
    return snapshot.docs.flatMap((doc) => {
      const parsed = adjustmentSchema.safeParse(doc.data());
      return parsed.success ? [parsed.data] : [];
    });
  }

  /**
   * Every adjustment across Organizations, for Jobs and Events to apply when
   * they build what they show. Small by nature: one per corrected record.
   */
  async function all(): Promise<OrganizationAdjustment[]> {
    const snapshot = await db.collectionGroup("adjustments").get();
    return snapshot.docs.flatMap((doc) => {
      const parsed = adjustmentSchema.safeParse(doc.data());
      return parsed.success ? [parsed.data] : [];
    });
  }

  /**
   * Say something about a record, or take it back: an adjustment that says
   * nothing is deleted. Checked against grants, never team membership.
   */
  async function save(
    organizationId: string,
    subject: NetworkSubject,
    command: AdjustmentCommand,
  ): Promise<OrganizationAdjustment | null> {
    requireVerified(subject);
    const target = collection(organizationId).doc(
      adjustmentDocumentId(command.recordType, command.recordId),
    );
    const result = await db.runTransaction(async (tx) => {
      const { organization, decision } = await readOrganizationAuthority(
        tx,
        db,
        organizationId,
        { subjectId: subject.uid, kind: "person" },
        "edit-authored-fields",
      );
      if (!organization || !decision.allowed) {
        throw new OrganizationTeamError("Organization unavailable.", 404);
      }
      const snapshot = await tx.get(target);
      const current = snapshot.exists
        ? adjustmentSchema.parse(snapshot.data())
        : null;
      if ((current?.revision ?? 0) !== command.expectedRevision) {
        throw new OrganizationTeamError(
          "Someone changed this just now. Reload before saving.",
          409,
        );
      }
      // A role's answer (still hiring, filled, always hiring) is given with
      // its own buttons; a correction keeps it, and whether the role is
      // closed follows the answer, not this command.
      const answer = current
        ? {
            answer: current.answer,
            answeredAt: current.answeredAt,
            answeredBy: current.answeredBy,
            label: current.label,
          }
        : NO_ROLE_ANSWER;
      const fields =
        command.recordType === "jobs.opening"
          ? { ...command.fields, closed: current?.closed ?? false }
          : command.fields;
      if (adjustmentIsEmpty({ ...fields, answer: answer.answer })) {
        if (current) {
          tx.delete(target);
        }
        return { organization, adjustment: null };
      }
      const adjustment = adjustmentSchema.parse({
        ...fields,
        ...answer,
        organizationId,
        recordType: command.recordType,
        recordId: command.recordId,
        updatedBy: subject.uid,
        updatedAt: new Date().toISOString(),
        revision: (current?.revision ?? 0) + 1,
      });
      tx.set(target, adjustment);
      return { organization, adjustment };
    });
    invalidateOrganizationProjection(result.organization);
    return result.adjustment;
  }

  /**
   * The one way a role's answer is written, from the page or from a reply
   * link. `by` says which: a team member is checked against grants here; a
   * reply link was checked by its token before this is called. A null answer
   * takes back what `by` said, and only that.
   */
  async function answer(
    organizationId: string,
    by:
      | { readonly kind: "team"; readonly subject: NetworkSubject }
      | Extract<RoleAnswerer, { kind: "link" }>,
    entries: readonly {
      readonly recordId: string;
      readonly label: string;
      readonly answer: EmployerAnswer | null;
    }[],
    now: Date = new Date(),
  ): Promise<OrganizationAdjustment[]> {
    if (by.kind === "team") {
      requireVerified(by.subject);
    }
    const signer = answeredByValue(
      by.kind === "team" ? { kind: "team", uid: by.subject.uid } : by,
    );
    const targets = entries.map((entry) => ({
      entry,
      ref: collection(organizationId).doc(
        adjustmentDocumentId("jobs.opening", entry.recordId),
      ),
    }));
    const result = await db.runTransaction(async (tx) => {
      const { organization, decision } = await readOrganizationAuthority(
        tx,
        db,
        organizationId,
        {
          subjectId: by.kind === "team" ? by.subject.uid : signer,
          kind: "person",
        },
        "edit-authored-fields",
      );
      if (!organization || (by.kind === "team" && !decision.allowed)) {
        throw new OrganizationTeamError("Organization unavailable.", 404);
      }
      const snapshots = await Promise.all(
        targets.map(({ ref }) => tx.get(ref)),
      );
      const saved: OrganizationAdjustment[] = [];
      targets.forEach(({ entry, ref }, index) => {
        const snapshot = snapshots[index];
        const current = snapshot?.exists
          ? adjustmentSchema.parse(snapshot.data())
          : null;
        if (entry.answer === null && current?.answeredBy !== signer) {
          return;
        }
        const next = {
          closed: entry.answer === "filled",
          pay: current?.pay ?? null,
          location: current?.location ?? null,
          note: current?.note ?? null,
          answer: entry.answer,
          answeredAt: entry.answer ? now.toISOString() : null,
          answeredBy: entry.answer ? signer : null,
          label: entry.label,
        };
        if (
          entry.answer !== null &&
          current?.answer === entry.answer &&
          current.answeredBy === signer &&
          current.answeredAt !== null &&
          now.getTime() - Date.parse(current.answeredAt) < RESTATED_AFTER_MS
        ) {
          // The same person saying the same thing again the same day keeps
          // its date. Said again later, or by someone else, it is a new
          // answer: it renews the date and takes the answer as theirs.
          return;
        }
        if (adjustmentIsEmpty(next)) {
          if (current) {
            tx.delete(ref);
          }
          return;
        }
        const adjustment = adjustmentSchema.parse({
          ...next,
          organizationId,
          recordType: "jobs.opening",
          recordId: entry.recordId,
          updatedBy: by.kind === "team" ? by.subject.uid : signer,
          updatedAt: now.toISOString(),
          revision: (current?.revision ?? 0) + 1,
        });
        tx.set(ref, adjustment);
        saved.push(adjustment);
      });
      return { organization, saved };
    });
    invalidateOrganizationProjection(result.organization);
    return result.saved;
  }

  /** Takes back every answer one reply link gave, when an operator revokes it. */
  async function withdrawLinkAnswers(
    organizationId: string,
    linkId: string,
  ): Promise<number> {
    const signer = answeredByValue({ kind: "link", linkId });
    const given = (await list(organizationId)).filter(
      (adjustment) => adjustment.answeredBy === signer,
    );
    if (given.length === 0) {
      return 0;
    }
    await answer(
      organizationId,
      { kind: "link", linkId },
      given.map((adjustment) => ({
        recordId: adjustment.recordId,
        label: adjustment.label ?? adjustment.recordId,
        answer: null,
      })),
    );
    return given.length;
  }

  return { list, all, save, answer, withdrawLinkAnswers };
}
