import type { PersonalData } from "@/domain/personalData";

/** Sign-in links asked for, an hour each. */
export const DOOR_REQUESTS_COLLECTION = "emailDoorRequests";

/** Links sent to the person's address go by `deleteDoorRequestsOf`. */
export const EMAIL_DOOR_PERSONAL_DATA: PersonalData = {
  linked: [{ collection: DOOR_REQUESTS_COLLECTION, fields: ["consumedByUid"] }],
};
