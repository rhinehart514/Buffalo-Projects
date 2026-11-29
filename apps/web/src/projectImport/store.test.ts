import { describe, expect, it } from "vitest";

import type { ImportedProject } from "./github";
import { choiceFor } from "./model";
import { createFirestoreFixture } from "@/test/firestoreFixture";

import {
  createShare,
  listChecks,
  ownerForShare,
  putChecks,
  readImportState,
  revokeShare,
  saveImport,
  tieWorkProject,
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

describe("checks posted by any skill", () => {
  const base = {
    repo: "me/app",
    verdict: "81",
    tone: "yes" as const,
    detail: "",
    source: "seo skill",
    simulated: false,
    runBy: "seo skill",
  };

  const poster = { kind: "user" as const, id: "owner", name: "Owner" };

  it("keeps a skill's own key and label, and every measured run for the trend", async () => {
    const { db } = createFirestoreFixture();
    await putChecks(
      "owner",
      [
        {
          ...base,
          analysis: "search",
          label: "Search",
          verdict: "62",
          measure: { value: 62, unit: "", better: "higher", max: 100 },
          runAt: "2026-11-01T06:00:00.000Z",
        },
      ],
      poster,
      db,
    );
    await putChecks(
      "owner",
      [
        {
          ...base,
          analysis: "search",
          label: "Search",
          measure: { value: 81, unit: "", better: "higher", max: 100 },
          runAt: "2026-11-12T06:00:00.000Z",
        },
      ],
      poster,
      db,
    );
    const [check] = await listChecks("owner", db);
    expect(check?.label).toBe("Search");
    expect(check?.measure?.value).toBe(81);
    expect(check?.history.map((run) => run.value)).toEqual([62, 81]);
  });

  it("clears a field the newer run leaves out instead of keeping a stale one", async () => {
    const { db } = createFirestoreFixture();
    await putChecks(
      "owner",
      [
        {
          ...base,
          analysis: "a11y",
          nextStep: "Add alt text",
          measure: { value: 88, unit: "", better: "higher" },
          runAt: "2026-11-01T06:00:00.000Z",
        },
      ],
      poster,
      db,
    );
    await putChecks(
      "owner",
      [
        {
          ...base,
          analysis: "a11y",
          verdict: "pass",
          runAt: "2026-11-12T06:00:00.000Z",
        },
      ],
      poster,
      db,
    );
    const [check] = await listChecks("owner", db);
    expect(check?.verdict).toBe("pass");
    expect(check?.nextStep).toBeUndefined();
    expect(check?.measure).toBeUndefined();
    expect(check?.history).toEqual([
      { value: 88, runAt: "2026-11-01T06:00:00.000Z" },
    ]);
  });

  it("records who posted from the server and replaces it on the next run", async () => {
    const { db, values } = createFirestoreFixture();
    const run = {
      ...base,
      analysis: "smoke" as const,
      runAt: "2026-11-01T06:00:00.000Z",
    };
    await putChecks("owner", [{ ...run, runBy: "tasha's script" }], poster, db);
    const [first] = await listChecks("owner", db);
    expect(first?.postedBy).toEqual(poster);
    expect(first?.runBy).toBe("tasha's script");
    const key = { kind: "key" as const, id: "owner", name: "Owner's API key" };
    await putChecks("owner", [run], key, db);
    const [second] = await listChecks("owner", db);
    expect(second?.postedBy).toEqual(key);
    expect(values.size).toBe(1);
  });

  it("still reads a record stored before posters were recorded", async () => {
    const { db, seed } = createFirestoreFixture();
    seed("builders/owner/projectChecks/me~app~smoke", {
      ...base,
      analysis: "smoke",
      runAt: "2026-11-01T06:00:00.000Z",
    });
    const [old] = await listChecks("owner", db);
    expect(old?.postedBy).toBeUndefined();
  });
});

describe("tieWorkProject", () => {
  it("keeps the tie through a re-import and a change of choice", async () => {
    const fixture = createFirestoreFixture();
    await saveImport(
      "u1",
      { login: "me", source: "oauth", projects: [importedProject] },
      fixture.db,
    );
    await tieWorkProject("u1", "me/app", "w1", fixture.db);
    await saveImport(
      "u1",
      { login: "me", source: "oauth", projects: [importedProject] },
      fixture.db,
    );
    const state = await readImportState("u1", fixture.db);
    expect(state?.workProjectIds).toEqual({ "me/app": "w1" });
  });

  it("ties an entry once: a second request settles on the first's, and only a gone record is replaced", async () => {
    const fixture = createFirestoreFixture();
    await saveImport(
      "u1",
      { login: "me", source: "oauth", projects: [importedProject] },
      fixture.db,
    );
    const first = await tieWorkProject("u1", "me/app", "w1", fixture.db);
    const second = await tieWorkProject("u1", "me/app", "w2", fixture.db);
    expect(first).toBe("w1");
    expect(second).toBe("w1");
    expect((await readImportState("u1", fixture.db))?.workProjectIds).toEqual({
      "me/app": first,
    });
    // A tie to a record that has gone is replaced only by naming it.
    expect(await tieWorkProject("u1", "me/app", "w3", fixture.db)).toBe(first);
    expect(await tieWorkProject("u1", "me/app", "w3", fixture.db, first)).toBe(
      "w3",
    );
  });
});
