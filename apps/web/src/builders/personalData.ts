import type { PersonalData } from "@/domain/personalData";

/** When a person last looked at Projects. */
export const PROJECTS_VISITS_COLLECTION = "projectsVisits";

export const BUILDERS_PERSONAL_DATA: PersonalData = {
  // `users/{uid}` holds which Claude, GitHub or LinkedIn account signs in.
  documents: ["users", PROJECTS_VISITS_COLLECTION],
};
