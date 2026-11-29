import "server-only";

import type { ProjectReference } from "@buffalo/schema";
import type { Firestore, Transaction } from "firebase-admin/firestore";

import { isBuilderAccountDisabled } from "@/domain/builderStatus";
import type { OrganizationRecordV1 } from "@/organizations/contracts";
import type { OrganizationOperation } from "@/organizations/policy";
import { readOrganizationAuthority } from "@/organizations/transactionAuthority";
import {
  projectAuthoritySchema,
  projectRelationship,
} from "@/projects/relationships";
import { projectDocument } from "@/projects/repository";

export interface PartyActor {
  readonly uid: string;
  readonly emailVerified: boolean;
}

/** The party an engagement names; a person is judged against its Project. */
export type PartyIdentity =
  | { readonly kind: "organization"; readonly id: string }
  | {
      readonly kind: "builder";
      readonly id: string;
      readonly project: ProjectReference;
    };

export interface PartyAuthority {
  readonly allowed: boolean;
  /** The Organization record, when the party is one. */
  readonly organization: OrganizationRecordV1 | null;
}

/**
 * Whether this actor may speak for the party of an engagement. A person
 * speaks for themselves: their own account, active, with no edit authority
 * on the Project, so nobody signs for both sides. An Organization is spoken
 * for by the grant holders its own policy admits (ADR 0005, 0006), and
 * writing needs a verified email.
 */
export async function readPartyAuthority(
  transaction: Transaction,
  database: Firestore,
  party: PartyIdentity,
  actor: PartyActor,
  operation: OrganizationOperation,
): Promise<PartyAuthority> {
  if (party.kind === "organization") {
    const { organization, decision } = await readOrganizationAuthority(
      transaction,
      database,
      party.id,
      { subjectId: actor.uid, kind: "person" },
      operation,
    );
    return {
      organization,
      allowed:
        organization !== null &&
        decision.allowed &&
        (operation === "read" || actor.emailVerified),
    };
  }
  if (actor.uid !== party.id) {
    return { allowed: false, organization: null };
  }
  const [person, document] = await Promise.all([
    transaction.get(database.collection("builders").doc(party.id)),
    transaction.get(
      projectDocument(party.project.ownerId, party.project.projectId, database),
    ),
  ]);
  const stored = projectAuthoritySchema.safeParse(document.data());
  const relationship = stored.success
    ? projectRelationship(party.project.ownerId, stored.data, party.id)
    : null;
  return {
    organization: null,
    allowed:
      person.exists &&
      !isBuilderAccountDisabled(person.data() ?? {}) &&
      relationship !== "owner" &&
      relationship !== "co_owner",
  };
}
