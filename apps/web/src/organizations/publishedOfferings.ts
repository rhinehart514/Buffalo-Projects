import "server-only";

import type { Firestore, Transaction } from "firebase-admin/firestore";

import { offeringSchema, type OrganizationOffering } from "./offeringContracts";
import { ORGANIZATIONS_COLLECTION } from "./storagePaths";

export function publishedOffering(
  stored: OrganizationOffering,
  legacy: "allow" | "require-published-fields" = "allow",
): OrganizationOffering | null {
  if (stored.state === "closed") {
    return null;
  }
  if (stored.publishedFields) {
    return { ...stored, ...stored.publishedFields, state: "published" };
  }
  return legacy === "allow" && stored.state === "published" ? stored : null;
}

export function offeringDeadlinePassed(
  offering: OrganizationOffering,
  now: number,
): boolean {
  return Boolean(offering.deadline && Date.parse(offering.deadline) <= now);
}

export async function readOpenOrganizationBrief(
  transaction: Transaction,
  database: Firestore,
  organizationId: string,
  offeringId: string,
  now: Date,
  unavailable: (message: string) => Error,
) {
  const snapshot = await transaction.get(
    database
      .collection(ORGANIZATIONS_COLLECTION)
      .doc(organizationId)
      .collection("offerings")
      .doc(offeringId),
  );
  const parsed = snapshot.exists
    ? offeringSchema.safeParse(snapshot.data())
    : null;
  const offering = parsed?.success
    ? publishedOffering(parsed.data, "require-published-fields")
    : null;
  if (!offering || offering.kind !== "project") {
    throw unavailable("This brief is no longer open");
  }
  if (offeringDeadlinePassed(offering, now.getTime())) {
    throw unavailable("This brief's deadline has passed");
  }
  return {
    offeringId,
    title: offering.title,
    description: offering.description,
    deadline: offering.deadline,
  };
}
