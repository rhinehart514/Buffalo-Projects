import { handleCohortInterestPost } from "../handler";

export async function POST(request: Request) {
  return handleCohortInterestPost(request, "events_calendar");
}
