import "server-only";

import type {
  CohortParticipantStatus,
  CohortRecordV1,
} from "@/cohorts/contracts";
import { createFirestoreCohortRepository } from "@/cohorts/repository";
import { isCohortMember } from "@/incubator/interest";
import { getBuilder } from "@/services/domainService";

interface SkillsRoomDependencies {
  readCohorts: (
    uid: string,
  ) => Promise<readonly Pick<CohortRecordV1, "id" | "lifecycle">[]>;
  readParticipantStatus: (
    cohortId: string,
    uid: string,
  ) => Promise<CohortParticipantStatus | null>;
  readWeeklyMembership: (uid: string) => Promise<boolean>;
}

/** Room membership is separate from permission to read a WorkEntry. */
export function createSkillsRoomReader(dependencies: SkillsRoomDependencies) {
  return async (builderId: string, readerId: string): Promise<boolean> => {
    const builderCohorts = await dependencies.readCohorts(builderId);
    for (const cohort of builderCohorts) {
      if (cohort.lifecycle === "closed") {
        continue;
      }
      const [builder, reader] = await Promise.all([
        dependencies.readParticipantStatus(cohort.id, builderId),
        dependencies.readParticipantStatus(cohort.id, readerId),
      ]);
      if (builder === "active" && reader === "active") {
        return true;
      }
    }
    // The weekly room currently also admits members through cohort-interest.
    const members = await Promise.all([
      dependencies.readWeeklyMembership(builderId),
      dependencies.readWeeklyMembership(readerId),
    ]);
    return members.every(Boolean);
  };
}

export const shareSkillsRoom = createSkillsRoomReader({
  readCohorts: async (uid) =>
    (await createFirestoreCohortRepository().listCohortsForSubject?.(uid)) ??
    [],
  readParticipantStatus: async (cohortId, uid) =>
    (
      await createFirestoreCohortRepository().getParticipantForSubject(
        cohortId,
        uid,
      )
    )?.status ?? null,
  readWeeklyMembership: async (uid) => {
    const builder = await getBuilder(uid);
    return builder?.email ? isCohortMember(builder.email) : false;
  },
});
