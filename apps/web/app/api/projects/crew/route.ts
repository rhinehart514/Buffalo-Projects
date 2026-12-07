import { buildJson } from "@/lib/http/response";
import { recordRoute } from "@/projectRecord/http";
import { readPeople } from "@/projectRecord/people";
import { readCrew } from "@/projectRecord/store";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/projects/crew: everyone on your projects and the agents each runs. */
export function GET(request: Request) {
  return recordRoute(request, async (grant) => {
    const crew = await readCrew(adminDb, grant);
    return buildJson({
      people: await readPeople(crew.people),
      agents: crew.agents,
      groups: crew.groups,
    });
  });
}
