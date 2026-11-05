// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { claudeRoutineRunner, cursorCloudRunner, fakeRunner } from "./runners";
import { createDelegationService, type ReviewDraftWriter } from "./service";

import { BuildForbidden, BuildInvalid } from "@/lib/operationErrors";
import { changeProjectModel, readProjectModel } from "@/projectModel/service";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const project = { ownerId: "jacob", projectId: "bp" };
const now = () => new Date("2026-10-05T12:00:00Z");
const previousEnv = { ...process.env };

beforeAll(() => {
  process.env["PROJECT_MODEL_BUILDER_IDS"] = "jacob,marshall,noah";
  process.env["OAUTH_ENCRYPTION_KEY"] =
    "test-key-for-agent-connections-0123456789";
});
afterAll(() => {
  process.env = previousEnv;
});

function setup() {
  const fixture = createFirestoreFixture();
  for (const id of ["jacob", "marshall", "noah", "stranger"]) {
    fixture.seed(`builders/${id}`, {
      name: id[0]?.toUpperCase() + id.slice(1),
    });
  }
  fixture.seed("builders/jacob/projects/bp", {
    title: "Buffalo Projects",
    privacy: "private",
    coOwnerIds: ["marshall"],
    collaboratorIds: ["noah"],
  });
  const runner = fakeRunner();
  const written: Array<{
    builderId: string;
    sourceRef: string;
    artifactUrl: string;
  }> = [];
  const drafts: ReviewDraftWriter = {
    async write(builderId, draft) {
      written.push({
        builderId,
        sourceRef: draft.sourceRef,
        artifactUrl: draft.artifactUrl,
      });
      return `entry-${written.length}`;
    },
  };
  const service = createDelegationService({
    database: fixture.db,
    runners: new Map([["fake", runner]]),
    drafts,
    now,
  });
  return { fixture, runner, written, service };
}

async function seedModel(db: ReturnType<typeof createFirestoreFixture>["db"]) {
  await changeProjectModel(
    "jacob",
    project,
    0,
    [
      {
        kind: "setGoal",
        goal: {
          id: "g-people",
          title: "People in the room",
          unit: "people",
          target: 30,
          targetDate: "2026-10-13",
          current: 14,
        },
      },
      {
        kind: "proposeMove",
        move: {
          id: "m-email",
          text: "Send the Oct 6 details email",
          why: null,
          goalIds: ["g-people"],
          proposedVia: null,
        },
      },
    ],
    db,
    now(),
  );
}

describe("agent delegation", () => {
  let env: ReturnType<typeof setup>;
  beforeEach(async () => {
    env = setup();
    await seedModel(env.fixture.db);
  });

  it("keeps a connection's secret encrypted and out of every listing", async () => {
    const summary = await env.service.connectAgent("marshall", {
      label: "Marshall's test agent",
      repos: ["rhinehart514/Buffalo-Projects"],
      credential: { runner: "fake" },
    });
    const stored = env.fixture.values.get(
      `builders/marshall/agentConnections/${summary.id}`,
    );
    expect(stored?.["encryptedCredential"]).not.toContain("fake");
    expect(
      JSON.stringify(
        await env.service.listProjectConnections("jacob", project),
      ),
    ).not.toContain("encrypted");
  });

  it("waits for the agent's owner, runs on their account, and never moves the goal number", async () => {
    const connection = await env.service.connectAgent("marshall", {
      label: "Marshall's agent",
      repos: ["rhinehart514/Buffalo-Projects"],
      credential: { runner: "fake" },
    });
    const proposed = await env.service.requestAgentTask("jacob", {
      project,
      moveId: "m-email",
      connectionOwnerId: "marshall",
      connectionId: connection.id,
      repo: "rhinehart514/Buffalo-Projects",
    });
    expect(proposed.status).toBe("proposed");
    expect(env.runner.started).toHaveLength(0);

    await expect(
      env.service.decideAgentTask("jacob", {
        project,
        taskId: proposed.id,
        expectedRevision: 1,
        decision: "start",
      }),
    ).rejects.toThrow(/Only the agent's owner/u);

    const started = await env.service.decideAgentTask("marshall", {
      project,
      taskId: proposed.id,
      expectedRevision: 1,
      decision: "start",
    });
    expect(started.status).toBe("started");
    expect(env.runner.started[0]?.prompt).toContain(
      "Open a draft pull request. Do not merge it",
    );
    expect(env.runner.started[0]?.prompt).toContain(
      `buffalo-task: ${proposed.id}`,
    );
    const tasked = await readProjectModel("jacob", project, env.fixture.db);
    expect(
      tasked.model.moves.find((move) => move.id === "m-email")?.status,
    ).toBe("tasked");

    const returned = await env.service.syncAgentTask(
      "marshall",
      project,
      proposed.id,
    );
    expect(returned.status).toBe("returned");
    expect(env.written).toEqual([
      {
        builderId: "marshall",
        sourceRef: `agent-task:${proposed.id}`,
        artifactUrl: "https://github.com/example/repo/pull/1",
      },
    ]);

    const accepted = await env.service.decideAgentTask("marshall", {
      project,
      taskId: proposed.id,
      expectedRevision: returned.revision,
      decision: "accept",
    });
    expect(accepted.status).toBe("accepted");
    const after = await readProjectModel("jacob", project, env.fixture.db);
    expect(
      after.model.moves.find((move) => move.id === "m-email")?.status,
    ).toBe("done");
    expect(after.model.goals[0]?.current).toBe(14);
  });

  it("starts immediately when the requester owns the agent", async () => {
    const connection = await env.service.connectAgent("jacob", {
      label: "Jacob's agent",
      repos: ["rhinehart514/Buffalo-Projects"],
      credential: { runner: "fake" },
    });
    const task = await env.service.requestAgentTask("jacob", {
      project,
      moveId: "m-email",
      connectionOwnerId: "jacob",
      connectionId: connection.id,
      repo: "rhinehart514/Buffalo-Projects",
    });
    expect(task.status).toBe("started");
    expect(task.externalId).toBe("fake-1");
  });

  it("refuses a second handoff while the move is already with an agent", async () => {
    const connection = await env.service.connectAgent("marshall", {
      label: "Marshall's agent",
      repos: ["rhinehart514/Buffalo-Projects"],
      credential: { runner: "fake" },
    });
    const request = {
      project,
      moveId: "m-email",
      connectionOwnerId: "marshall",
      connectionId: connection.id,
      repo: "rhinehart514/Buffalo-Projects",
    };
    await env.service.requestAgentTask("jacob", request);
    await expect(
      env.service.requestAgentTask("jacob", request),
    ).rejects.toThrow(/already with an agent/u);
  });

  it("refuses repos outside the connection, collaborators' agents, and strangers", async () => {
    const connection = await env.service.connectAgent("marshall", {
      label: "Marshall's agent",
      repos: ["marshall/nopunt"],
      credential: { runner: "fake" },
    });
    await expect(
      env.service.requestAgentTask("jacob", {
        project,
        moveId: "m-email",
        connectionOwnerId: "marshall",
        connectionId: connection.id,
        repo: "rhinehart514/Buffalo-Projects",
      }),
    ).rejects.toThrow(/not connected to/u);

    const noahs = await env.service.connectAgent("noah", {
      label: "Noah's agent",
      repos: ["rhinehart514/Buffalo-Projects"],
      credential: { runner: "fake" },
    });
    await expect(
      env.service.requestAgentTask("noah", {
        project,
        moveId: "m-email",
        connectionOwnerId: "noah",
        connectionId: noahs.id,
        repo: "rhinehart514/Buffalo-Projects",
      }),
    ).rejects.toBeInstanceOf(BuildInvalid);

    process.env["PROJECT_MODEL_BUILDER_IDS"] = "jacob,marshall,noah,stranger";
    await expect(
      env.service.listAgentTasks("stranger", project),
    ).rejects.toBeInstanceOf(BuildForbidden);
    process.env["PROJECT_MODEL_BUILDER_IDS"] = "jacob,marshall,noah";
  });

  it("is off for anyone outside the allowlist", async () => {
    await expect(env.service.listAgentConnections("stranger")).rejects.toThrow(
      /not enabled/u,
    );
  });

  it("admits a builder by the GitHub account they connected", async () => {
    env.fixture.seed("builders/noah-gh", {
      name: "Noah",
      githubUsername: "NoahOwsh",
    });
    process.env["PROJECT_MODEL_BUILDER_IDS"] = "jacob,github:noahowsh";
    await expect(env.service.listAgentConnections("noah-gh")).resolves.toEqual(
      [],
    );
    await expect(env.service.listAgentConnections("marshall")).rejects.toThrow(
      /not enabled/u,
    );
    process.env["PROJECT_MODEL_BUILDER_IDS"] = "jacob,marshall,noah";
  });
});

describe("runners", () => {
  it("fires a Claude routine with the documented headers and body", async () => {
    const calls: Array<{ url: string; init: RequestInit }> = [];
    const runner = claudeRoutineRunner(async (url, init) => {
      calls.push({ url: String(url), init: init ?? {} });
      return Response.json({
        type: "routine_fire",
        claude_code_session_id: "session_01",
        claude_code_session_url: "https://claude.ai/code/session_01",
      });
    });
    const started = await runner.start(
      {
        runner: "claude-routine",
        routineId: "trig_01ABC",
        token: "sk-ant-oat01-xxxxxxxx",
      },
      { repo: "a/b", title: "t", prompt: "Buffalo Projects agent task x" },
    );
    expect(started).toEqual({
      externalId: "session_01",
      url: "https://claude.ai/code/session_01",
    });
    expect(calls[0]?.url).toBe(
      "https://api.anthropic.com/v1/claude_code/routines/trig_01ABC/fire",
    );
    const headers = new Headers(calls[0]?.init.headers);
    expect(headers.get("anthropic-beta")).toBe(
      "experimental-cc-routine-2026-04-01",
    );
    expect(headers.get("Authorization")).toBe("Bearer sk-ant-oat01-xxxxxxxx");
    expect(JSON.parse(String(calls[0]?.init.body))).toEqual({
      text: "Buffalo Projects agent task x",
    });
  });

  it("maps Cursor agent status to a returned pull request", async () => {
    const runner = cursorCloudRunner(async () =>
      Response.json({
        agent: {
          id: "bc-1",
          status: "IDLE",
          target: { prUrl: "https://github.com/a/b/pull/7" },
        },
      }),
    );
    await expect(
      runner.poll({ runner: "cursor-cloud", apiKey: "key_0123456789" }, "bc-1"),
    ).resolves.toEqual({
      state: "returned",
      artifactUrl: "https://github.com/a/b/pull/7",
      summary: null,
    });
  });
});

describe("transactional agent results", () => {
  it("does not create a review draft when the expected task revision is stale", async () => {
    const env = setup();
    await seedModel(env.fixture.db);
    const connection = await env.service.connectAgent("jacob", {
      label: "Owner agent",
      repos: ["rhinehart514/Buffalo-Projects"],
      credential: { runner: "fake" },
    });
    const task = await env.service.requestAgentTask("jacob", {
      project,
      moveId: "m-email",
      connectionOwnerId: "jacob",
      connectionId: connection.id,
      repo: "rhinehart514/Buffalo-Projects",
    });
    await expect(
      env.service.decideAgentTask("jacob", {
        project,
        taskId: task.id,
        expectedRevision: task.revision - 1,
        decision: "returned",
        artifactUrl: "https://github.com/rhinehart514/Buffalo-Projects/pull/1",
      }),
    ).rejects.toThrow("This task changed");
    expect(env.written).toEqual([]);
  });

  it("rejects a stored model that belongs to a different Project", async () => {
    const env = setup();
    await seedModel(env.fixture.db);
    const key = "builders/jacob/projects/bp/projectModel/current";
    const model = env.fixture.values.get(key)!;
    env.fixture.seed(key, { ...model, projectId: "another-project" });
    const connection = await env.service.connectAgent("jacob", {
      label: "Owner agent",
      repos: ["rhinehart514/Buffalo-Projects"],
      credential: { runner: "fake" },
    });
    await expect(
      env.service.requestAgentTask("jacob", {
        project,
        moveId: "m-email",
        connectionOwnerId: "jacob",
        connectionId: connection.id,
        repo: "rhinehart514/Buffalo-Projects",
      }),
    ).rejects.toThrow("Stored Project model is unreadable");
  });
});
