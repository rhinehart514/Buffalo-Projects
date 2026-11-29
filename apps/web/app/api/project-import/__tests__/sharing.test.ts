import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as imports from "../route";
import * as snapshot from "../snapshot/route";

import type { ImportedProject } from "@/projectImport/github";
import type { ProjectChoice, SharingLevel } from "@/projectImport/model";
import { readImportState } from "@/projectImport/store";
import { reservedWorkProjectId } from "@/projectImport/workProject";
import {
  executeAsk,
  getPublicAsk,
  listProjectAsks,
  listPublicProjectAsks,
} from "@/projectAsks/service";
import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
} from "@/test/adminNetworkFixture";
import { addDays, calendarDay } from "@/time/buffaloDate";

let fixture: ReturnType<typeof installAdminNetworkFixture>;

const repo: ImportedProject = {
  fullName: "owner/app",
  name: "app",
  owner: "owner",
  ownerIsOrg: false,
  private: false,
  description: "A small app",
  topics: [],
  languages: [],
  liveUrl: "https://app.test",
  liveUrlSource: null,
  liveStatus: 200,
  lastDeploy: null,
  deployHistory: [],
  iconUrl: null,
  lastCommit: null,
  pushedAt: "",
  commits30d: 1,
  commitsCapped: false,
  agentCommits30d: 0,
  activeDays30d: 1,
  people: ["owner"],
  agents: [],
  stage: "building",
  findings: [],
};

interface Snapshot {
  login: string;
  projects: ImportedProject[];
}
interface Patch {
  repo: string;
  choice: ProjectChoice;
}

function call(method: string, body: Snapshot | Patch, path = "") {
  return new Request(`https://bp.test/api/project-import${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer token",
    },
    body: JSON.stringify(body),
  });
}

const grid = (level: SharingLevel): Patch => ({
  repo: "owner/app",
  choice: { show: true, sharing: level, public: level === "public" },
});

beforeEach(() => {
  vi.stubEnv("PUBLIC_PROFILES_OPEN", "true");
  vi.stubEnv("PROJECT_IMPORT_ALLOWLIST_ONLY", "0");
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
  fixture = installAdminNetworkFixture("owner", "owner@example.org");
  fixture.seed("builders/owner", {
    status: "active",
    email: "owner@example.org",
    handle: "owner",
    privacy: "public",
  });
});
afterEach(() => {
  restoreAdminNetworkFixture();
  vi.unstubAllEnvs();
});

describe("a repository on the Grid and the Work Project it is", () => {
  it("is made when the import lands, and the Grid level is the Project's privacy", async () => {
    const projectId = reservedWorkProjectId("owner", "owner/app");
    const landed = await snapshot.POST(
      call("POST", { login: "owner", projects: [repo] }, "/snapshot"),
    );
    expect(landed.status).toBe(200);
    // The repository has its Work Project, private, before anyone asks.
    expect(
      fixture.values.get(`builders/owner/projects/${projectId}`),
    ).toMatchObject({ privacy: "private", title: "app" });
    expect((await readImportState("owner"))?.workProjectIds).toEqual({
      "owner/app": projectId,
    });

    const reference = { ownerId: "owner", projectId };
    const draft = await executeAsk("owner", {
      action: "save",
      id: "ask-1",
      expectedRevision: 0,
      projectId,
      kind: "need",
      title: "Hands",
      text: "Two Saturdays.",
      reach: null,
      expiresOn: addDays(calendarDay(new Date()), 30),
    });
    // Private on the Project: nothing can be published yet.
    await expect(
      executeAsk("owner", {
        action: "publish",
        id: "ask-1",
        expectedRevision: draft.revision,
        approveExactContent: true,
      }),
    ).rejects.toThrow("must be public");

    const opened = await imports.PATCH(call("PATCH", grid("public")));
    expect(await opened.json()).toEqual({
      ok: true,
      workProjectId: projectId,
      privacy: "public",
    });
    expect(
      fixture.values.get(`builders/owner/projects/${projectId}`),
    ).toMatchObject({ privacy: "public" });
    const published = await executeAsk("owner", {
      action: "publish",
      id: "ask-1",
      expectedRevision: draft.revision,
      approveExactContent: true,
    });
    expect(await getPublicAsk("ask-1")).toMatchObject({ status: "open" });
    expect(await listPublicProjectAsks(reference)).toHaveLength(1);

    // Back to private: the Project is private, the ask is gone and stays gone.
    const closed = await imports.PATCH(call("PATCH", grid("private")));
    expect(await closed.json()).toMatchObject({ privacy: "private" });
    expect(await getPublicAsk("ask-1")).toBeNull();
    expect(await listPublicProjectAsks(reference)).toEqual([]);
    expect(
      (await listProjectAsks("owner", reference)).find(
        (ask) => ask.id === "ask-1",
      ),
    ).toMatchObject({
      publication: "withdrawn",
      revision: published.revision + 1,
    });
    const again = await imports.PATCH(call("PATCH", grid("public")));
    expect(await again.json()).toMatchObject({ privacy: "public" });
    expect(await getPublicAsk("ask-1")).toBeNull();
  });

  it("maps link and team, keeps a rename on the Work Project, and ties an entry before it needs a level", async () => {
    // The import landed without a Work Project (an older import).
    fixture.seed("builders/owner/projectImport/state", {
      login: "owner",
      source: "push",
      importedAt: "2026-11-01T00:00:00Z",
      projects: [repo],
      choices: {},
    });
    const projectId = reservedWorkProjectId("owner", "owner/app");
    expect((await readImportState("owner"))?.workProjectIds).toEqual({});

    const linked = await imports.PATCH(call("PATCH", grid("link")));
    expect(await linked.json()).toMatchObject({
      workProjectId: projectId,
      privacy: "link",
    });
    const stored = fixture.values.get(`builders/owner/projects/${projectId}`);
    expect(stored).toMatchObject({ privacy: "link" });
    expect(stored?.["shareToken"]).toEqual(expect.any(String));

    const team = await imports.PATCH(call("PATCH", grid("team")));
    expect(await team.json()).toMatchObject({ privacy: "private" });
    expect(
      (await readImportState("owner"))?.choices["owner/app"],
    ).toMatchObject({ sharing: "team" });

    await imports.PATCH(
      call("PATCH", {
        repo: "owner/app",
        choice: { show: true, title: "App, renamed", description: "New line" },
      }),
    );
    expect(
      fixture.values.get(`builders/owner/projects/${projectId}`),
    ).toMatchObject({ title: "App, renamed", description: "New line" });
  });
});
