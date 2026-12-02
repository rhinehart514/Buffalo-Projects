import { afterEach, describe, expect, it, vi } from "vitest";
import type { z } from "zod";

import { askCommandSchema } from "./contracts";
import {
  draftAsksFromFile,
  executeAsk,
  getPublicAsk,
  listProjectAsks,
  listPublicAsks,
  listPublicProjectAsks,
  withdrawPublishedAsks,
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

  it("keeps a published ask published when it is saved with the same words", async () => {
    setup();
    const draft = await save("ask-1");
    const published = await publish("ask-1", draft.revision);
    const saved = await save("ask-1", published.revision);
    expect(saved).toMatchObject({
      publication: "published",
      approvedAt: published.approvedAt,
    });
    expect(await getPublicAsk("ask-1")).toMatchObject({ status: "open" });
  });

  it("publishes only where the Project's own page is public", async () => {
    const fixture = setup();
    const draft = await save("ask-1");
    fixture.seed("builders/owner/projects/project", {
      title: "Mural",
      privacy: "public",
      ownerPageHidden: ["owner"],
    });
    await expect(publish("ask-1", draft.revision)).rejects.toThrow(
      "must be public",
    );
    fixture.seed("builders/owner/projects/project", {
      title: "Mural",
      privacy: "public",
    });
    fixture.seed("builders/owner", {
      status: "active",
      email: "owner@example.com",
      privacy: "private",
    });
    await expect(publish("ask-1", draft.revision)).rejects.toThrow(
      "must be public",
    );
  });

  it("withdraws what was published when the Project stops being public, without resolving it", async () => {
    const fixture = setup();
    const draft = await save("ask-1");
    await publish("ask-1", draft.revision);
    const resolvedDraft = await save("ask-2");
    const second = await publish("ask-2", resolvedDraft.revision);
    await executeAsk("owner", {
      action: "resolve",
      id: "ask-2",
      expectedRevision: second.revision,
      resolution: "Found two",
    });
    fixture.seed("builders/owner/projects/project", {
      title: "Mural",
      privacy: "private",
    });
    expect(await withdrawPublishedAsks(reference)).toBe(1);
    fixture.seed("builders/owner/projects/project", {
      title: "Mural",
      privacy: "public",
    });
    // Public again, and nothing comes back without a fresh approval.
    expect(await getPublicAsk("ask-1")).toBeNull();
    const asks = await listProjectAsks("owner", reference);
    expect(asks.find((ask) => ask.id === "ask-1")).toMatchObject({
      publication: "withdrawn",
      lifecycle: "open",
      resolution: null,
    });
    expect(asks.find((ask) => ask.id === "ask-2")).toMatchObject({
      publication: "published",
      lifecycle: "resolved",
    });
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
    await expect(save("ask-4")).rejects.toThrow(
      "3 asks at once, drafts included",
    );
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

  it("refuses every write from someone who does not own the Project", async () => {
    const fixture = setup();
    fixture.seed("builders/stranger", {
      status: "active",
      email: "stranger@example.com",
      privacy: "public",
    });
    const draft = await save("ask-1");
    const published = await publish("ask-1", draft.revision);
    const asStranger = (command: z.input<typeof askCommandSchema>) =>
      executeAsk("stranger", askCommandSchema.parse(command));
    await expect(
      asStranger({
        action: "save",
        id: "ask-2",
        expectedRevision: 0,
        projectId: "project",
        ...words,
      }),
    ).rejects.toThrow("Project is unavailable");
    const writes: z.input<typeof askCommandSchema>[] = [
      {
        action: "publish",
        id: "ask-1",
        expectedRevision: published.revision,
        approveExactContent: true,
      },
      {
        action: "resolve",
        id: "ask-1",
        expectedRevision: published.revision,
        resolution: "Taken over",
      },
      {
        action: "withdraw",
        id: "ask-1",
        expectedRevision: published.revision,
      },
    ];
    for (const command of writes) {
      await expect(asStranger(command)).rejects.toThrow(
        "Record is unavailable",
      );
    }
    expect(await getPublicAsk("ask-1")).toMatchObject({
      status: "open",
      text: words.text,
    });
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

  it("match an ask by its heading, so editing it or pushing again never duplicates or overwrites it", async () => {
    setup();
    const file = {
      kind: "need" as const,
      title: "Studio hours",
      text: "Tuesday nights.",
      reach: null,
    };
    await draftAsksFromFile("owner", "owner", "project", [file]);
    const [first] = await listProjectAsks("owner", reference);
    if (!first) {
      throw new Error("Expected a draft");
    }
    // The owner edits the draft on the site; the file's heading still names it.
    const edited = await executeAsk(
      "owner",
      askCommandSchema.parse({
        action: "save",
        id: first.id,
        expectedRevision: first.revision,
        projectId: "project",
        kind: "need",
        title: "Studio hours, Tuesdays",
        text: "Tuesday nights, doors at 6.",
        reach: null,
        expiresOn: first.expiresOn,
      }),
    );
    expect(edited.source).toBe(first.source);
    expect(
      await draftAsksFromFile("owner", "owner", "project", [file]),
    ).toEqual({ drafted: 0, skipped: [] });
    expect(await listProjectAsks("owner", reference)).toEqual([edited]);

    // Nor do a newer file's words change an approved ask.
    const approved = await publish(edited.id, edited.revision);
    expect(
      await draftAsksFromFile("owner", "owner", "project", [
        { ...file, text: "Changed in the file." },
      ]),
    ).toEqual({ drafted: 0, skipped: [] });
    const [kept] = await listProjectAsks("owner", reference);
    expect(kept).toMatchObject({
      publication: "published",
      text: "Tuesday nights, doors at 6.",
      revision: approved.revision,
    });

    // A withdrawn ask does not come back from a push.
    await executeAsk("owner", {
      action: "withdraw",
      id: approved.id,
      expectedRevision: approved.revision,
    });
    expect(
      await draftAsksFromFile("owner", "owner", "project", [file]),
    ).toEqual({ drafted: 0, skipped: [] });
    expect(await listProjectAsks("owner", reference)).toHaveLength(1);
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
    expect(result.skipped[0]).toContain("3 asks at once, drafts included");
  });
});
