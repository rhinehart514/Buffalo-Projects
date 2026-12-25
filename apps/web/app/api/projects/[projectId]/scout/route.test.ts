// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import * as results from "../../../teams/[teamId]/results/route";

import * as scout from "./route";

import {
  createProject,
  mintAgentKey,
  personGrant,
} from "@/projectRecord/store";
import type {
  ScoutAnswerInput,
  ScoutLookInput,
  ScoutView,
} from "@/scout/contracts";
import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
  signInAs,
} from "@/test/adminNetworkFixture";

/** The scout's addresses, through sign-in, the gate and the real store. */

const NOW = new Date("2026-12-25T15:00:00Z");
const LOOK = {
  making: "Murals for shops",
  kinds: ["buyer"],
  buyerWords: ["painting"],
} satisfies ScoutLookInput;
type Body = Partial<ScoutLookInput> | ScoutAnswerInput | { forget: string };

let fixture: ReturnType<typeof installAdminNetworkFixture>;
let projectId: string;

const asking = (method: string, body?: Body, token: string | null = "t") =>
  new Request("https://bp.test/api", {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : null),
    },
    ...(body ? { body: JSON.stringify(body) } : null),
  });
const project = () => ({ params: Promise.resolve({ projectId }) });
const team = { params: Promise.resolve({ teamId: "t1" }) };
const signIn = (uid: string) => {
  fixture.seed(`builders/${uid}`, { status: "active", email: `${uid}@x.test` });
  signInAs(uid, `${uid}@x.test`);
};
async function view(response: Promise<Response>): Promise<ScoutView> {
  const read = await response;
  expect(read.status).toBe(200);
  // SAFETY: the route answers with what readScout returns.
  return (await read.json()) as ScoutView;
}

beforeEach(async () => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  vi.stubEnv("PROJECT_SCOUT_OPEN", "ana-owner,eve-other");
  fixture = installAdminNetworkFixture("ana-owner", "ana-owner@x.test");
  ({ id: projectId } = await createProject(
    fixture.db,
    personGrant("ana-owner"),
    { name: "Murals", line: "", status: "active" },
    NOW,
  ));
  fixture.seed("teams/t1", {
    id: "t1",
    name: "Program",
    createdBy: "ana-owner",
    createdAt: NOW.toISOString(),
  });
  fixture.seed("teamMembers/t1_ana-owner", {
    teamId: "t1",
    uid: "ana-owner",
    role: "owner",
    joinedAt: NOW.toISOString(),
  });
  fixture.seed(`recordTeamLinks/${projectId}`, {
    projectId,
    teamId: "t1",
    linkedAt: NOW.toISOString(),
    granted: [],
  });
});
afterEach(() => {
  restoreAdminNetworkFixture();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

const everyWay = () => [
  scout.GET(asking("GET"), project()),
  scout.PUT(asking("PUT", LOOK), project()),
  scout.POST(asking("POST", { forget: "buyer:x" }), project()),
  scout.DELETE(asking("DELETE"), project()),
  results.GET(asking("GET"), team),
];

it("is not there while it is off, for people it doesn't name, or for strangers", async () => {
  vi.stubEnv("PROJECT_SCOUT_OPEN", "");
  for (const response of everyWay()) {
    expect((await response).status).toBe(404);
  }
  vi.stubEnv("PROJECT_SCOUT_OPEN", "eve-other");
  for (const response of everyWay()) {
    expect((await response).status).toBe(404);
  }
  signIn("eve-other");
  for (const response of everyWay()) {
    expect([403, 404]).toContain((await response).status);
  }
});

it("refuses anyone who isn't signed in", async () => {
  for (const response of [
    scout.GET(asking("GET", undefined, null), project()),
    results.GET(asking("GET", undefined, null), team),
  ]) {
    expect((await response).status).toBe(401);
  }
});

it("keeps a look and an answer, gives the owner the file, and forgets both", async () => {
  const made = await view(scout.PUT(asking("PUT", LOOK), project()));
  const key = made.openings[0]!.key;
  const answered = await view(
    scout.POST(
      asking("POST", {
        key,
        askedOn: "2026-12-01",
        said: "yes",
        answeredOn: "2026-12-11",
      }),
      project(),
    ),
  );
  expect(answered.answers).toMatchObject([{ key, said: "yes", mine: true }]);

  const file = await results.GET(asking("GET"), team);
  expect(file.headers.get("Content-Type")).toContain("text/csv");
  expect(file.headers.get("Cache-Control")).toBe("private, no-store");
  expect(await file.text()).toContain('"2026-12-01","yes","2026-12-11"');

  const { token } = await mintAgentKey(
    fixture.db,
    "ana-owner",
    { label: "ChatGPT", scopes: ["read"], projectIds: null },
    NOW,
  );
  expect(
    (await results.GET(asking("GET", undefined, token), team)).status,
  ).toBe(403);

  expect(
    (await view(scout.POST(asking("POST", { forget: key }), project())))
      .answers,
  ).toEqual([]);
  expect(
    (await view(scout.DELETE(asking("DELETE"), project()))).look,
  ).toBeNull();
});

it("says what is wrong with a look it can't keep", async () => {
  const response = await scout.PUT(
    asking("PUT", { kinds: ["buyer"] }),
    project(),
  );
  expect(response.status).toBe(400);
});
