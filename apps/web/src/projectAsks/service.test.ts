import { afterEach, describe, expect, it, vi } from "vitest";

import { askCommandSchema } from "./contracts";
import {
  draftAsksFromFile,
  executeAsk,
  getPublicAsk,
  listProjectAsks,
  listPublicAsks,
  listPublicProjectAsks,
} from "./service";

import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
} from "@/test/adminNetworkFixture";
import { addDays, calendarDay } from "@/time/buffaloDate";

afterEach(() => {
  restoreAdminNetworkFixture();
  vi.unstubAllEnvs();
});

const reference = { ownerId: "owner", projectId: "project" };
const today = calendarDay(new Date());
const words = {
  kind: "need" as const,
  title: "A second pair of hands",
  text: "Two people on Saturdays in April.",
  reach: "Painters near the park",
  expiresOn: addDays(today, 30),
};

function setup(privacy = "public") {
  vi.stubEnv("PUBLIC_PROFILES_OPEN", "true");
  const fixture = installAdminNetworkFixture("owner", "owner@example.com");
  fixture.seed("builders/owner", {
    status: "active",
    email: "owner@example.com",
    privacy: "public",
  });
  fixture.seed("builders/owner/projects/project", { title: "Mural", privacy });
  fixture.seed("builders/owner/projects/other", { title: "Zine", privacy });
  return fixture;
}

function save(id: string, revision = 0, change = {}) {
  return executeAsk(
    "owner",
    askCommandSchema.parse({
      action: "save",
      id,
      expectedRevision: revision,
      projectId: "project",
      ...words,
      ...change,
    }),
  );
}

function publish(id: string, revision: number) {
  return executeAsk("owner", {
    action: "publish",
    id,
    expectedRevision: revision,
    approveExactContent: true,
  });
}

describe("a Project's asks", () => {
  it("keeps an ask a private draft until its exact words are approved", async () => {
    setup();
    const draft = await save("ask-1");
    expect(draft).toMatchObject({ publication: "draft", approvedAt: null });
    expect(await getPublicAsk("ask-1")).toBeNull();
    expect(await listPublicProjectAsks(reference)).toEqual([]);

    const published = await publish("ask-1", draft.revision);
    expect(published.approvedAt).not.toBeNull();
    expect(await getPublicAsk("ask-1")).toMatchObject({
      status: "open",
      text: words.text,
      reach: words.reach,
    });
    expect(
      (await listPublicProjectAsks(reference)).map((ask) => ask.id),
    ).toEqual(["ask-1"]);
  });

  it("takes an edited ask back to a draft and never reopens a resolved one", async () => {
    setup();
    const draft = await save("ask-1");
    const published = await publish("ask-1", draft.revision);
    const edited = await save("ask-1", published.revision, {
      text: "Three people.",
    });
    expect(edited).toMatchObject({ publication: "draft", approvedAt: null });
    expect(await getPublicAsk("ask-1")).toBeNull();

    const again = await publish("ask-1", edited.revision);
    const resolved = await executeAsk("owner", {
      action: "resolve",
      id: "ask-1",
      expectedRevision: again.revision,
      resolution: "Found two",
    });
    expect(await getPublicAsk("ask-1")).toMatchObject({
      status: "resolved",
      resolution: "Found two",
      responseUrl: null,
    });
    await expect(save("ask-1", resolved.revision)).rejects.toThrow(
      "resolved ask stays as it is",
    );
  });

  it("publishes only on a public Project and only an ask that was saved", async () => {
    setup("private");
    const draft = await save("ask-1");
    await expect(publish("ask-1", draft.revision)).rejects.toThrow(
      "must be public",
    );
    await expect(publish("missing", 0)).rejects.toThrow();
  });

  it("allows three open asks, frees a place when one is withdrawn, and keeps drafts in the count", async () => {
    setup();
    await save("ask-1");
    await save("ask-2");
    await save("ask-3");
    await expect(save("ask-4")).rejects.toThrow("3 open asks");
    const second = (await listProjectAsks("owner", reference)).find(
      (ask) => ask.id === "ask-2",
    );
    await executeAsk("owner", {
      action: "withdraw",
      id: "ask-2",
      expectedRevision: second?.revision ?? 0,
    });
    await save("ask-4");
    // Another Project has its own three.
    await executeAsk(
      "owner",
      askCommandSchema.parse({
        action: "save",
        id: "elsewhere",
        expectedRevision: 0,
        projectId: "other",
        ...words,
      }),
    );
  });

  it("will not move an ask to another Project or let someone else change it", async () => {
    setup();
    const draft = await save("ask-1");
    await expect(
      executeAsk(
        "owner",
        askCommandSchema.parse({
          action: "save",
          id: "ask-1",
          expectedRevision: draft.revision,
          projectId: "other",
          ...words,
        }),
      ),
    ).rejects.toThrow("different Project");
    await expect(listProjectAsks("someone-else", reference)).rejects.toThrow();
  });

  it("hides an ask whose Project is no longer public, and one whose stored words were altered", async () => {
    const fixture = setup();
    const draft = await save("ask-1");
    await publish("ask-1", draft.revision);
    fixture.seed("builders/owner/projects/project", {
      title: "Mural",
      privacy: "private",
    });
    expect(await getPublicAsk("ask-1")).toBeNull();
    expect((await listPublicAsks(null)).asks).toEqual([]);
    fixture.seed("builders/owner/projects/project", {
      title: "Mural",
      privacy: "public",
    });
    expect((await listPublicAsks(null)).asks).toHaveLength(1);
    fixture.seed("projectAskPublications/ask-1", {
      ...fixture.values.get("projectAskPublications/ask-1"),
      text: "Never approved",
    });
    expect(await getPublicAsk("ask-1")).toBeNull();
    expect((await listPublicAsks(null)).asks).toEqual([]);
  });

  it("shows nothing while public pages are closed", async () => {
    setup();
    const draft = await save("ask-1");
    await publish("ask-1", draft.revision);
    vi.stubEnv("PUBLIC_PROFILES_OPEN", "false");
    expect(await getPublicAsk("ask-1")).toBeNull();
    expect(await listPublicProjectAsks(reference)).toEqual([]);
  });
});

describe("asks named in a project.md", () => {
  it("become drafts once, never published, and a co-owner's file adds none", async () => {
    setup();
    const named = [
      {
        kind: "offer" as const,
        title: "Studio hours",
        text: "Tuesday nights, free.",
        reach: null,
      },
    ];
    expect(await draftAsksFromFile("owner", "owner", "project", named)).toEqual(
      { drafted: 1, skipped: [] },
    );
    expect(await draftAsksFromFile("owner", "owner", "project", named)).toEqual(
      { drafted: 0, skipped: [] },
    );
    const [kept] = await listProjectAsks("owner", reference);
    expect(kept).toMatchObject({
      publication: "draft",
      title: "Studio hours",
      expiresOn: addDays(today, 30),
    });
    expect(
      await draftAsksFromFile("co-owner", "owner", "project", [
        { ...named[0]!, title: "Another" },
      ]),
    ).toEqual({
      drafted: 0,
      skipped: ["Only the Project's owner can add asks"],
    });
  });

  it("say why one was left out when the Project already has three open", async () => {
    setup();
    await save("ask-1");
    await save("ask-2");
    await save("ask-3");
    const result = await draftAsksFromFile("owner", "owner", "project", [
      { kind: "need", title: "One more", text: "Please.", reach: null },
    ]);
    expect(result.drafted).toBe(0);
    expect(result.skipped[0]).toContain("3 open asks");
  });
});
