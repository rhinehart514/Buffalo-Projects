import { describe, expect, it } from "vitest";

import type { ImportedProject } from "./github";
import { choiceFor } from "./model";
import { createFirestoreFixture } from "@/test/firestoreFixture";

import {
  createShare,
  ownerForShare,
  readImportState,
  revokeShare,
  saveImport,
} from "./store";

const importedProject: ImportedProject = {
  fullName: "me/app",
  name: "app",
  owner: "me",
  ownerIsOrg: false,
  private: false,
  description: null,
  topics: [],
  languages: [],
  liveUrl: null,
  liveUrlSource: null,
  liveStatus: null,
  lastDeploy: null,
  deployHistory: [],
  iconUrl: null,
  lastCommit: null,
  pushedAt: "",
  commits30d: 1,
  commitsCapped: false,
  agentCommits30d: 0,
  activeDays30d: 1,
  people: ["me"],
  agents: [],
  stage: "building",
  findings: [],
};

describe("readImportState", () => {
  it("gives every reader a choices map even before the owner has made a choice", async () => {
    const fixture = createFirestoreFixture();
    fixture.seed("builders/u1/projectImport/state", {
      login: "me",
      importedAt: "2026-10-28T00:00:00Z",
      source: "push",
      projects: [],
    });
    const state = await readImportState("u1", fixture.db);
    expect(state?.choices).toEqual({});
    expect(choiceFor(state!, importedProject)).toEqual({ show: true });
  });

  it("returns null when nothing was imported", async () => {
    expect(await readImportState("u1", createFirestoreFixture().db)).toBeNull();
  });
});

it("rejects malformed import state at the repository boundary", async () => {
  const fixture = createFirestoreFixture();
  fixture.seed("builders/owner/projectImport/state", {
    login: "owner",
    source: "push",
    projects: "corrupt",
    importedAt: "2026-11-05",
  });
  await expect(readImportState("owner", fixture.db)).rejects.toThrow();
});

describe("Project import sharing", () => {
  it("rotates and revokes public access without changing the imported work or another owner", async () => {
    const fixture = createFirestoreFixture();
    await saveImport(
      "owner",
      { login: "owner", source: "push", projects: [importedProject] },
      fixture.db,
    );
    await saveImport(
      "other",
      { login: "other", source: "push", projects: [] },
      fixture.db,
    );
    const otherToken = await createShare("other", fixture.db);
    const first = await createShare("owner", fixture.db);
    expect(await ownerForShare(first, fixture.db)).toBe("owner");
    const second = await createShare("owner", fixture.db);

    expect(await ownerForShare(first, fixture.db)).toBeNull();
    expect(fixture.values.has(`projectImportShares/${first}`)).toBe(false);
    expect(await ownerForShare(second, fixture.db)).toBe("owner");
    await revokeShare("owner", fixture.db);
    expect(await ownerForShare(second, fixture.db)).toBeNull();
    expect(await ownerForShare(otherToken, fixture.db)).toBe("other");
    expect(await readImportState("owner", fixture.db)).toMatchObject({
      login: "owner",
      source: "push",
      projects: [importedProject],
      shareToken: null,
    });
  });

  it("rejects a stale share index when the owner's current token differs", async () => {
    const fixture = createFirestoreFixture();
    const token = "stale-share-token";
    fixture.seed(`projectImportShares/${token}`, { uid: "owner" });
    fixture.seed("builders/owner/projectImport/state", {
      shareToken: "current-share-token",
    });
    expect(await ownerForShare(token, fixture.db)).toBeNull();
    fixture.values.delete("builders/owner/projectImport/state");
    expect(await ownerForShare(token, fixture.db)).toBeNull();
  });

  it("retains owner choices and the active share across a fresh import", async () => {
    const fixture = createFirestoreFixture();
    fixture.seed("builders/owner/projectImport/state", {
      login: "owner",
      importedAt: "2026-10-28T00:00:00Z",
      source: "push",
      projects: [],
      choices: { "owner/app": { show: true, public: false } },
    });
    const token = await createShare("owner", fixture.db);
    await saveImport(
      "owner",
      { login: "renamed", source: "oauth", projects: [] },
      fixture.db,
    );
    expect(await ownerForShare(token, fixture.db)).toBe("owner");
    expect(await readImportState("owner", fixture.db)).toMatchObject({
      login: "renamed",
      source: "oauth",
      shareToken: token,
      choices: { "owner/app": { show: true, public: false } },
    });
  });
});
