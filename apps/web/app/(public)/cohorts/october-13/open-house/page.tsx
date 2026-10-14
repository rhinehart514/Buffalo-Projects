import { permanentRedirect } from "next/navigation";

import { WEEKLY_COHORT_NIGHT } from "@/incubator/weeklyNight";

/** The October 13 open house has passed; its link now lands on the weekly night. */
export default function OpenHousePage() {
  permanentRedirect(WEEKLY_COHORT_NIGHT.path);
}
