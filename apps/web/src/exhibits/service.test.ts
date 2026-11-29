import { afterEach, describe, expect, it } from "vitest";

import { exhibitCommandSchema } from "./contracts";
import { askFingerprint } from "@/projectAsks/core";
import { executeExhibit, getPublicExhibit } from "./service";

import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
} from "@/test/adminNetworkFixture";

afterEach(restoreAdminNetworkFixture);

function setup() {
  const fixture = installAdminNetworkFixture("owner", "owner@example.com");
  fixture.seed("builders/owner", {
    status: "active",
    email: "owner@example.com",
    privacy: "public",
  });
  fixture.seed("builders/owner/projects/project", {
    title: "Prototype",
    privacy: "public",
  });
  const evidence = {
    title: "Demo",
    projectId: "project",
    visibility: "public",
  };
  fixture.seed("builders/owner/workEntries/work", evidence);
  const save = exhibitCommandSchema.parse({
    action: "save",
    id: "exhibit",
    expectedRevision: 0,
    project: { ownerId: "owner", projectId: "project" },
    details: {
      format: "software",
      question: "Does it work?",
      before: "Idea",
      now: "Demo",
      learned: "",
      nextNeed: "",
      demoUrl: null,
      allowScienceFairDisplay: true,
    },
    workEntryIds: ["work", "work"],
    askId: null,
  });
  const publish = exhibitCommandSchema.parse({
    action: "publish",
    id: "exhibit",
    expectedRevision: 1,
    approveExactContent: true,
  });
  return { fixture, evidence, save, publish };
}

describe("Exhibit source reads through their owners", () => {
  it("accepts legacy partial work records, deduplicates IDs, and rechecks public evidence", async () => {
    const { fixture, evidence, save, publish } = setup();
    const draft = await executeExhibit("owner", save);
    expect(draft.evidence).toHaveLength(1);
    expect(draft.evidence[0]).toMatchObject({
      workEntryId: "work",
      title: "Demo",
      links: [],
    });
    await executeExhibit("owner", publish);
    expect(await getPublicExhibit("exhibit")).not.toBeNull();
    fixture.seed("builders/owner/workEntries/work", {
      ...evidence,
      agentDrafted: true,
    });
    expect(await getPublicExhibit("exhibit")).toBeNull();
  });

  for (const fields of [{ visibility: "private" }, { agentDrafted: true }]) {
    it(`saves ${JSON.stringify(fields)} evidence but refuses to publish it`, async () => {
      const { fixture, evidence, save, publish } = setup();
      fixture.seed("builders/owner/workEntries/work", {
        ...evidence,
        ...fields,
      });
      await executeExhibit("owner", save);
      await expect(executeExhibit("owner", publish)).rejects.toThrow(
        "Selected work evidence is missing, private, unapproved or belongs to another Project",
      );
    });
  }

  for (const fields of [
    { projectId: "other" },
    { title: "" },
    { evidenceLinks: ["javascript:alert(1)"] },
  ]) {
    it(`rejects inadmissible work evidence ${JSON.stringify(fields)}`, async () => {
      const { fixture, evidence, save } = setup();
      fixture.seed("builders/owner/workEntries/work", {
        ...evidence,
        ...fields,
      });
      await expect(executeExhibit("owner", save)).rejects.toThrow(
        "Selected work evidence is missing, private, unapproved or belongs to another Project",
      );
    });
  }

  it("preserves the missing-work failure message", async () => {
    const { fixture, save } = setup();
    fixture.values.delete("builders/owner/workEntries/work");
    await expect(executeExhibit("owner", save)).rejects.toThrow(
      "Selected work evidence is missing, private, unapproved or belongs to another Project",
    );
  });

  it("links only one of this Project's own published asks", async () => {
    const { fixture, save, publish: publishCommand } = setup();
    if (save.action !== "save") {
      throw new Error("Expected save command");
    }
    const ask = {
      id: "ask-1",
      ownerId: "owner",
      revision: 1,
      createdAt: "2026-10-01T12:00:00.000Z",
      updatedAt: "2026-10-01T12:00:00.000Z",
      project: save.project,
      kind: "need",
      title: "Prototype feedback",
      text: "Feedback",
      reach: null,
      expiresOn: "2026-10-15",
      publication: "draft",
      lifecycle: "open",
      resolution: null,
      sourceFingerprint: "unused-until-published",
      approvedAt: null,
    };
    const refused =
      "The follow-up ask must be one of this Project's published asks";
    // No such ask, someone else's ask, and another Project's ask are all refused.
    await expect(
      executeExhibit("owner", { ...save, askId: "ask-1" }),
    ).rejects.toThrow(refused);
    fixture.seed("projectAskPublications/ask-1", { ...ask, ownerId: "other" });
    await expect(
      executeExhibit("owner", { ...save, askId: "ask-1" }),
    ).rejects.toThrow(refused);
    fixture.seed("projectAskPublications/ask-1", {
      ...ask,
      project: { ownerId: "owner", projectId: "other-project" },
    });
    await expect(
      executeExhibit("owner", { ...save, askId: "ask-1" }),
    ).rejects.toThrow(refused);
    // A draft is not an ask a reader can follow.
    fixture.seed("projectAskPublications/ask-1", ask);
    await expect(
      executeExhibit("owner", { ...save, askId: "ask-1" }),
    ).rejects.toThrow(refused);
    const content = {
      kind: ask.kind,
      title: ask.title,
      text: ask.text,
      reach: ask.reach,
      expiresOn: "2099-10-15",
    };
    const published = {
      ...ask,
      ...content,
      publication: "published",
      sourceFingerprint: askFingerprint(content),
      approvedAt: "2026-10-01T12:00:00.000Z",
    };
    fixture.seed("projectAskPublications/ask-1", published);
    expect(
      (await executeExhibit("owner", { ...save, askId: "ask-1" })).askId,
    ).toBe("ask-1");

    // Once the ask stops being public the approved exhibit stays, minus the link.
    await executeExhibit("owner", { ...publishCommand });
    expect((await getPublicExhibit("exhibit"))?.askUrl).toBe(
      "https://buffaloprojects.com/asks/ask-1",
    );
    fixture.seed("projectAskPublications/ask-1", {
      ...published,
      publication: "withdrawn",
    });
    expect(await getPublicExhibit("exhibit")).toMatchObject({ askUrl: null });
  });

  it("hides an exhibit whose Project was renamed or whose words were edited after approval", async () => {
    const { fixture, save, publish } = setup();
    await executeExhibit("owner", save);
    await executeExhibit("owner", publish);
    expect(await getPublicExhibit("exhibit")).not.toBeNull();
    fixture.seed("builders/owner/projects/project", {
      title: "Renamed",
      privacy: "public",
    });
    expect(await getPublicExhibit("exhibit")).toBeNull();
    fixture.seed("builders/owner/projects/project", {
      title: "Prototype",
      privacy: "public",
    });
    expect(await getPublicExhibit("exhibit")).not.toBeNull();
    const stored = fixture.values.get("projectExhibits/exhibit");
    fixture.seed("projectExhibits/exhibit", {
      ...stored,
      details: { ...stored?.["details"], now: "Never approved" },
    });
    expect(await getPublicExhibit("exhibit")).toBeNull();
  });
});
