import { WEEKLY_MEETING_TIME } from "./weeklyNight";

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
  planningWindow: "Cohorts start October 13, 2026",
  status: `Interest intake open; cohorts meet ${WEEKLY_MEETING_TIME}`,
  otherDays:
    "October 13 doesn’t work for you? We’re planning groups on other days too. Register interest to hear about upcoming cohorts as dates are confirmed.",
} as const;
