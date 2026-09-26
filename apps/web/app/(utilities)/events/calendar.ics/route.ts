import { createCalendarFeedRoute } from "../_components/calendar-route";

import { listPublishedCohortSessions } from "@/composition/publicCohortSessions";

export const dynamic = "force-dynamic";
export const GET = createCalendarFeedRoute(listPublishedCohortSessions);
