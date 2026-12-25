import { EMAIL_SUBSCRIPTIONS_COLLECTION } from "./emailSubscriptions";

import type { PersonalData } from "@/domain/personalData";

/** Alert sign-ups kept by address, from before alerts needed an account. */
export const ALERTS_PERSONAL_DATA: PersonalData = {
  byEmail: [EMAIL_SUBSCRIPTIONS_COLLECTION],
};
