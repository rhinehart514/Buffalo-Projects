import { WEEKLY_COHORT_NIGHT, WEEKLY_MEETING_TIME } from "./weeklyNight";

/** Public facts for Tuesday nights and the interest form that follows them. */
export const OPEN_COHORT_INTEREST = {
  name: "Tuesday nights",
  area: "Buffalo",
  place: "469 Franklin Makerspace",
  operatorSite: WEEKLY_COHORT_NIGHT.placeUrl,
  cost: "Free",
  time: WEEKLY_MEETING_TIME,
  planningWindow: `Every ${WEEKLY_COHORT_NIGHT.day}, ${WEEKLY_COHORT_NIGHT.hours}`,
  status: `Interest form open; we meet ${WEEKLY_MEETING_TIME}`,
  otherDays:
    "Tuesdays don’t work for you? We’re planning groups on other days too. Register interest to hear when they’re set.",
} as const;
