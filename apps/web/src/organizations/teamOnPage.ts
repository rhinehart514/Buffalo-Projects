import "server-only";

import type { Firestore } from "firebase-admin/firestore";

import { createOrganizationAdjustments } from "./adjustments";
import { findPublicOrganization } from "./capabilities";
import { createEmployerReadStore } from "./employerReadStore";
import { createOrganizationOfferings } from "./offerings";
import { readRoleAnswers } from "./roleAnswersRead";
import type { TeamOnPageRecord } from "./teamOnPageContracts";
import { readOrganizationAuthority } from "./transactionAuthority";

import type { OrganizationLinkV1 } from "@/organizationRecord/contracts";
import { isOrganizationGrantActive } from "@/organizationRecord/policy";
import { postedJobs } from "@/organizationRecord/postedJobs";
import { adminDb } from "@/services/firebaseAdmin";
import type { NetworkSubject } from "@/services/http/networkAuth";

/**
 * What an Organization's own people see on its public page and nobody else
 * does: whether they may change it, what they have said about its roles, the
 * roles and events they posted, and the authored fields as stored. Read only
 * for a person whose grant lets them edit; everyone else gets null and the
 * page as visitors see it. Grants decide, never team membership (ADR 0006).
 */
export async function readTeamOnPage(
  organizationId: string,
  subject: NetworkSubject,
  db: Firestore = adminDb,
  now: Date = new Date(),
): Promise<TeamOnPageRecord | null> {
  if (!organizationId || organizationId.includes("/")) {
    return null;
  }
  const authority = await db.runTransaction(
    (tx) =>
      readOrganizationAuthority(
        tx,
        db,
        organizationId,
        { subjectId: subject.uid, kind: "person" },
        "edit-authored-fields",
        { requireExistingOrganization: true },
      ),
    { readOnly: true },
  );
  const { organization, grants, decision } = authority;
  if (!organization || !decision.allowed || !decision.grant) {
    return null;
  }
  // Role answers wait only on the page's jobs, not on the other two reads.
  const [adjustments, offerings, answers] = await Promise.all([
    createOrganizationAdjustments(db).list(organizationId),
    createOrganizationOfferings(db).list(organizationId, subject),
    findPublicOrganization({ idOrSlug: organizationId })
      .catch(() => null)
      .then((read) =>
        readRoleAnswers(
          organizationId,
          read?.found && read.projection ? read.projection.jobs : [],
          {
            adjustments: createOrganizationAdjustments(db),
            reads: createEmployerReadStore(db),
            now: () => now,
          },
        ),
      ),
  ]);
  const people = new Set(
    grants
      .filter(
        (grant) =>
          grant.subjectKind === "person" &&
          grant.role !== "viewer" &&
          isOrganizationGrantActive(grant, now),
      )
      .map((grant) => grant.subjectId),
  );
  const links: readonly OrganizationLinkV1[] = organization.authoredLinks;
  return {
    organizationId: organization.id,
    role: decision.grant.role === "owner" ? "owner" : "steward",
    people: people.size,
    verified: subject.emailVerified && Boolean(subject.email),
    authored: {
      revision: organization.revision,
      description: organization.authoredDescription,
      website: organization.canonicalWebsite,
      links: links.map((link) => ({
        kind: link.kind,
        label: link.label,
        url: link.url,
      })),
    },
    adjustments,
    offerings,
    posted: Object.fromEntries(
      postedJobs(organizationId, offerings, adjustments, now.getTime()).map(
        ({ offering, recordId, standing }) => [
          offering.id,
          { recordId, standing },
        ],
      ),
    ),
    answers: Object.fromEntries(answers.byRecord),
  };
}
