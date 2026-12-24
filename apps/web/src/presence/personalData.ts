import type { PersonalData } from "@/domain/personalData";

/** The nights a person said they're going to. */
export const PRESENCE_MARKS_COLLECTION = "presenceMarks";

export const PRESENCE_PERSONAL_DATA: PersonalData = {
  // The private calendar feeds are retired; stored ones still go.
  documents: ["presenceCalendarOwners"],
  linked: [
    {
      collection: PRESENCE_MARKS_COLLECTION,
      fields: ["uid"],
      shownAs: "nights",
    },
    { collection: "presenceCalendars", fields: ["uid"] },
  ],
};
