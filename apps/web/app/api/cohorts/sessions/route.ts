import { handlePublicCohortSessions } from "./handler";

import { listPublishedCohortSessions } from "@/composition/publicCohortSessions";

export const dynamic = "force-dynamic";
export async function GET() {
  return handlePublicCohortSessions(listPublishedCohortSessions);
}
