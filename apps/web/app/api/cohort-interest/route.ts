import { handleCohortInterestPost } from "./handler";

export async function POST(request: Request) {
  return handleCohortInterestPost(request, {
    source: "open_cohorts_landing",
  });
}
