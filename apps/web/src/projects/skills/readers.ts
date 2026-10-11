import "server-only";
import type { CohortInterestStatus } from "@buffalo/schema";

import type {
  CohortParticipantStatus,
  CohortRecordV1,
} from "@/cohorts/contracts";
import { createFirestoreCohortRepository } from "@/cohorts/repository";
import { readWeeklyRoomMembershipStatus } from "@/incubator/interest";
import { getBuilder } from "@/services/domainService";

interface SkillsRoomDependencies {
  readCohorts: (
    uid: string,
  ) => Promise<readonly Pick<CohortRecordV1, "id" | "lifecycle">[]>;
  readParticipantStatus: (
    cohortId: string,
    uid: string,
  ) => Promise<CohortParticipantStatus | null>;
  readWeeklyMembershipStatus: (
    uid: string,
  ) => Promise<CohortInterestStatus | null>;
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
    // A pending interest signup cannot grant community evidence access.
    const members = await Promise.all([
      dependencies.readWeeklyMembershipStatus(builderId),
      dependencies.readWeeklyMembershipStatus(readerId),
    ]);
    return members.every((status) => status === "active");
  };
}

/** The stores the live room reader consults; tests pass faithful fakes. */
export interface SkillsRoomSources {
  cohorts: () => {
    listCohortsForSubject?(
      uid: string,
    ): Promise<readonly Pick<CohortRecordV1, "id" | "lifecycle">[]>;
    getParticipantForSubject(
      cohortId: string,
      uid: string,
    ): Promise<{ status: CohortParticipantStatus } | null>;
  };
  getBuilder: (uid: string) => Promise<{ email?: string | null } | null>;
  readWeeklyMembershipStatus: (
    email: string,
  ) => Promise<CohortInterestStatus | null>;
}

export function createSkillsRoomDependencies(
  sources: SkillsRoomSources,
): SkillsRoomDependencies {
  return {
    readCohorts: async (uid) =>
      (await sources.cohorts().listCohortsForSubject?.(uid)) ?? [],
    readParticipantStatus: async (cohortId, uid) =>
      (await sources.cohorts().getParticipantForSubject(cohortId, uid))
        ?.status ?? null,
    readWeeklyMembershipStatus: async (uid) => {
      const builder = await sources.getBuilder(uid);
      return builder?.email
        ? sources.readWeeklyMembershipStatus(builder.email)
        : null;
    },
  };
}

export const shareSkillsRoom = createSkillsRoomReader(
  createSkillsRoomDependencies({
    cohorts: createFirestoreCohortRepository,
    getBuilder,
    readWeeklyMembershipStatus: readWeeklyRoomMembershipStatus,
  }),
);
