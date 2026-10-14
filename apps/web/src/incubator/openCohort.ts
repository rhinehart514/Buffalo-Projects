import { WEEKLY_COHORT_NIGHT, WEEKLY_MEETING_TIME } from "./weeklyNight";

/** Public planning facts for the planned startup and business leader cohorts. */
export const OPEN_COHORT_INTEREST = {
  name: "Planned startup and business leader cohorts",
  area: "Buffalo",
  place: "469 Franklin Makerspace",
  operatorSite: "https://469franklin.com/",
  spacePath: "/spaces/469-franklin",
  spaceStatus:
    "Initial flagship Space; independently operated makerspace hosting the first cohorts",
  cost: "Free",
  time: WEEKLY_MEETING_TIME,
  planningWindow: `Cohorts meet every ${WEEKLY_COHORT_NIGHT.day}, ${WEEKLY_COHORT_NIGHT.hours}`,
  status: `Interest intake open; cohorts meet ${WEEKLY_MEETING_TIME}`,
  otherDays:
    "Tuesdays don’t work for you? We’re planning groups on other days too. Register interest to hear when they’re set.",
} as const;
