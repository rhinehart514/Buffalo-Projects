import "server-only";

import type { Firestore } from "firebase-admin/firestore";

import {
  adjustmentDocumentId,
  adjustmentIsEmpty,
  adjustmentSchema,
  type AdjustmentCommand,
  type OrganizationAdjustment,
} from "./adjustmentContracts";
import { invalidateOrganizationProjection } from "./invalidation";
import { readOrganizationAuthority } from "./transactionAuthority";

import type { NetworkSubject } from "@/lib/http/networkAuth";
import {
  OrganizationTeamError,
  requireVerified,
} from "@/organizations/managementErrors";
import { ORGANIZATIONS_COLLECTION } from "@/organizations/storagePaths";
import { adminDb } from "@/services/firebaseAdmin";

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
      if (adjustmentIsEmpty(command.fields)) {
        if (current) {
          tx.delete(target);
        }
        return { organization, adjustment: null };
      }
      const adjustment = adjustmentSchema.parse({
        ...command.fields,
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

  return { list, all, save };
}
