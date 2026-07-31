import { handleCohortInterestPost } from "../handler";

export async function POST(request: Request) {
  return handleCohortInterestPost(request, {
    source: "events_calendar",
  });
}
