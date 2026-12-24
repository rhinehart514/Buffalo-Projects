import type { PersonalData } from "@/domain/personalData";

/** The notes a person sent from the Feedback tab, with any reply. */
export const FEEDBACK_PERSONAL_DATA: PersonalData = {
  linked: [{ collection: "feedbackNotes", fields: ["uid"] }],
};
