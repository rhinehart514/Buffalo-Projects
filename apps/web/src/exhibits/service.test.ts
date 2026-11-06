import { afterEach, describe, expect, it } from "vitest";

import { exhibitCommandSchema } from "./contracts";
import { executeExhibit, getPublicExhibit } from "./service";

import { projectAskId } from "@/projectAsks/service";
import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
} from "@/test/adminNetworkFixture";

afterEach(restoreAdminNetworkFixture);

function setup() {
  const fixture = installAdminNetworkFixture("owner", "owner@example.com");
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

  it("preserves missing-work and linked-ask failure messages", async () => {
    const { fixture, save } = setup();
    fixture.values.delete("builders/owner/workEntries/work");
    await expect(executeExhibit("owner", save)).rejects.toThrow(
      "Selected work evidence is missing, private, unapproved or belongs to another Project",
    );
    if (save.action !== "save") {
      throw new Error("Expected save command");
    }
    await expect(
      executeExhibit("owner", { ...save, workEntryIds: [], askId: "other" }),
    ).rejects.toThrow("The follow-up ask must belong to this Project");
    const askId = projectAskId("owner", "project");
    await expect(
      executeExhibit("owner", { ...save, workEntryIds: [], askId }),
    ).rejects.toThrow("Save the Project ask before linking it");
  });

  it("links only a valid saved ask owned by the actor, preserving legacy stored identity admission", async () => {
    const { fixture, save } = setup();
    if (save.action !== "save") {
      throw new Error("Expected save command");
    }
    const askId = projectAskId("owner", "project");
    const ask = {
      id: "legacy-record-id",
      ownerId: "owner",
      revision: 1,
      createdAt: "2026-10-01T12:00:00.000Z",
      updatedAt: "2026-10-01T12:00:00.000Z",
      project: save.project,
      title: "Prototype",
      text: "Feedback",
      kind: "need",
      expiresOn: "2026-10-15",
      publication: "draft",
      lifecycle: "open",
      resolution: null,
      sourceFingerprint: "legacy",
      approvedAt: null,
    };
    fixture.seed(`projectAskPublications/${askId}`, {
      ...ask,
      ownerId: "other",
    });
    await expect(executeExhibit("owner", { ...save, askId })).rejects.toThrow(
      "Save the Project ask before linking it",
    );
    fixture.seed(`projectAskPublications/${askId}`, ask);
    expect((await executeExhibit("owner", { ...save, askId })).askId).toBe(
      askId,
    );
  });
});
