import type { PersonalData } from "@/domain/personalData";

/** Tuesday night sign-ups, one per address, keyed by an HMAC of it. */
export const COHORT_INTEREST_COLLECTION = "cohortInterest";

export const INCUBATOR_PERSONAL_DATA: PersonalData = {
  byEmail: [COHORT_INTEREST_COLLECTION],
};
