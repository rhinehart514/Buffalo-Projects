import { projectCreateSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { readPeople } from "@/projectRecord/people";
import { createProject, readPortfolio } from "@/projectRecord/store";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/projects: every project this person or key can reach, with its state. */
export function GET(request: Request) {
  return recordRoute(request, async (grant) => {
    const projects = await readPortfolio(adminDb, grant, new Date());
    const people = await readPeople(
      projects.flatMap((row) => [
        ...row.project.memberIds,
        ...row.state.activeAgents.map((agent) => agent.holderId),
      ]),
    );
    return buildJson({ projects, people });
  });
}

/** POST /api/projects { name, line?, status? } */
export function POST(request: Request) {
  return recordRoute(request, async (grant) => {
    const input = await readRecordBody(request, projectCreateSchema);
    return buildJson(
      { project: await createProject(adminDb, grant, input, new Date()) },
      201,
    );
  });
}
