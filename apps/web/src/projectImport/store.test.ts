import type { Firestore } from "firebase-admin/firestore";
import { describe, expect, it } from "vitest";

import { choiceFor } from "./model";
import { createFirestoreFixture } from "@/test/firestoreFixture";

import { readImportState } from "./store";

/** Just enough of Firestore for one document read at builders/{uid}/projectImport/state. */
function oneDocument(
  data: Record<string, string | null | object[]> | null,
): Firestore {
  const doc = {
    get: () => Promise.resolve({ exists: data !== null, data: () => data }),
    collection: () => ({ doc: () => doc }),
  };
  // SAFETY: readImportState only calls collection().doc().collection().doc().get().
  return { collection: () => ({ doc: () => doc }) } as never;
}

describe("readImportState", () => {
  it("gives every reader a choices map even before the owner has made a choice", async () => {
    const state = await readImportState(
      "u1",
      oneDocument({
        login: "me",
        importedAt: "2026-10-28T00:00:00Z",
        source: "push",
        projects: [],
      }),
    );
    expect(state?.choices).toEqual({});
    expect(() =>
      choiceFor(state!, {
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
      }),
    ).not.toThrow();
  });

  it("returns null when nothing was imported", async () => {
    expect(await readImportState("u1", oneDocument(null))).toBeNull();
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
