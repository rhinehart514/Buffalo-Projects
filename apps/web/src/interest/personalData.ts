import type { PersonalData } from "@/domain/personalData";

/** Every Organization, role or event someone followed or asked about. */
export const INTERESTS_COLLECTION = "interests";

export const INTEREST_PERSONAL_DATA: PersonalData = {
  linked: [
    { collection: INTERESTS_COLLECTION, fields: ["uid"], shownAs: "follows" },
  ],
};
