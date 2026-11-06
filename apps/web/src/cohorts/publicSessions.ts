import "server-only";
import type { Firestore } from "firebase-admin/firestore";

import { isPublicCohortSummary } from "./policy";
import { cohortDocument, createFirestoreCohortRepository } from "./repository";
import { sessionPublications } from "./sessionPublication";

import {
  sessionPublicationSchema,
  type SessionPublication,
} from "@/cohorts/sessionPublication";
import type { SpaceRequestEvidence } from "@/spaces/requestAdmission";
import { readSpaceRequestEvidence } from "@/spaces/requestEvidence";
/** Only the request fields the publication check reads. */
/**
 * A published session before time and Space checks. Only public meeting
 * fields are kept: agenda, location, and video link never enter the cache.
 */
export interface CohortSessionCandidate {
  readonly cohort: {
    readonly id: string;
    readonly name: string;
    readonly slug: string | null;
    readonly convenerOrganizationId: string | null;
  };
  readonly publication: SessionPublication;
  readonly meeting: {
    readonly id: string;
    readonly title: string;
    readonly startsAt: string;
    readonly endsAt: string;
    readonly updatedAt: string;
  } | null;
  readonly request: SpaceRequestEvidence | "missing" | "invalid" | null;
}

export async function loadCohortSessionCandidates(
  db: Firestore,
): Promise<CohortSessionCandidate[]> {
  const repository = createFirestoreCohortRepository(db);
  const cohorts = (await repository.listCohorts()).filter(
    isPublicCohortSummary,
  );
  const groups = await Promise.all(
    cohorts.map(async (cohort) => {
      const [snapshot, meetings] = await Promise.all([
        sessionPublications(cohortDocument(cohort.id, db)).get(),
        repository.listMeetings(cohort.id),
      ]);
      return Promise.all(
        snapshot.docs.map(async (doc): Promise<CohortSessionCandidate> => {
          const publication = sessionPublicationSchema.parse(doc.data());
          const meeting =
            meetings.find(
              (item) =>
                item.id === publication.meetingId &&
                item.status === "scheduled",
            ) ?? null;
          let request: CohortSessionCandidate["request"] = null;
          if (meeting && publication.spaceId && publication.spaceRequestId) {
            const result = await readSpaceRequestEvidence(
              publication.spaceId,
              publication.spaceRequestId,
              db,
            );
            request =
              result.status === "found" ? result.evidence : result.status;
          }
          return {
            cohort: {
              id: cohort.id,
              name: cohort.name,
              slug: cohort.slug,
              convenerOrganizationId: cohort.convenerOrganizationId ?? null,
            },
            publication,
            meeting: meeting
              ? {
                  id: meeting.id,
                  title: meeting.title,
                  startsAt: meeting.startsAt,
                  endsAt: meeting.endsAt,
                  updatedAt: meeting.updatedAt,
                }
              : null,
            request,
          };
        }),
      );
    }),
  );
  return groups.flat();
}
