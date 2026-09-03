import { describe, expect, it } from "vitest";

import { GET as getBuilder, DELETE as deleteBuilder } from "./me/route";
import { GET as getInvites } from "./me/invites/route";
import { POST as updatePrivacy } from "./me/privacy/route";
import {
  GET as getScanIgnore,
  PUT as putScanIgnore,
} from "./me/scan-ignore/route";
import {
  GET as getVouchTokens,
  POST as createVouchToken,
} from "./me/vouch-tokens/route";
import { GET as getVouches } from "./me/vouches/route";
import { GET as getProjects, POST as createProject } from "./projects/route";
import {
  GET as getProject,
  PUT as updateProject,
  DELETE as deleteProject,
} from "./projects/[projectId]/route";
import { DELETE as deleteCoOwner } from "./projects/[projectId]/co-owners/route";
import { PATCH as updateOwnership } from "./projects/[projectId]/ownership/route";
import {
  GET as getWorkEntries,
  POST as createWorkEntry,
} from "./work-entries/route";
import {
  PUT as updateWorkEntry,
  PATCH as patchWorkEntry,
  DELETE as deleteWorkEntry,
} from "./work-entries/[entryId]/route";

const projectContext = {
  params: Promise.resolve({ projectId: "project-1" }),
};
const entryContext = {
  params: Promise.resolve({ entryId: "entry-1" }),
};

function request(method: string): Request {
  return new Request("https://buffaloprojects.com/api/builder", {
    method,
    headers: { "Content-Type": "application/json" },
    body: method === "GET" ? undefined : "{}",
  });
}

async function expectUnauthorized(result: Promise<Response>): Promise<void> {
  const response = await result;
  expect(response.status).toBe(401);
  await expect(response.json()).resolves.toEqual({ error: "Unauthorized" });
}

describe("Builder authentication boundary", () => {
  it("rejects every private Builder operation without a session or API key", async () => {
    await expectUnauthorized(getBuilder(request("GET")));
    await expectUnauthorized(deleteBuilder(request("DELETE")));
    await expectUnauthorized(getInvites(request("GET")));
    await expectUnauthorized(updatePrivacy(request("POST")));
    await expectUnauthorized(getScanIgnore(request("GET")));
    await expectUnauthorized(putScanIgnore(request("PUT")));
    await expectUnauthorized(getVouchTokens(request("GET")));
    await expectUnauthorized(createVouchToken(request("POST")));
    await expectUnauthorized(getVouches(request("GET")));
    await expectUnauthorized(getProjects(request("GET")));
    await expectUnauthorized(createProject(request("POST")));
    await expectUnauthorized(getProject(request("GET"), projectContext));
    await expectUnauthorized(updateProject(request("PUT"), projectContext));
    await expectUnauthorized(deleteProject(request("DELETE"), projectContext));
    await expectUnauthorized(deleteCoOwner(request("DELETE"), projectContext));
    await expectUnauthorized(updateOwnership(request("PATCH"), projectContext));
    await expectUnauthorized(getWorkEntries(request("GET")));
    await expectUnauthorized(createWorkEntry(request("POST")));
    await expectUnauthorized(updateWorkEntry(request("PUT"), entryContext));
    await expectUnauthorized(patchWorkEntry(request("PATCH"), entryContext));
    await expectUnauthorized(deleteWorkEntry(request("DELETE"), entryContext));
  });
});
