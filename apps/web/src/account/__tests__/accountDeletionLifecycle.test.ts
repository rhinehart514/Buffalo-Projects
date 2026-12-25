import type { DocumentData } from "firebase-admin/firestore";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  fakeDb,
  setBuilder,
  setOwnedProjects,
  raceProjectShareBeforeCommit,
  getBuilderData,
  getIntentData,
} = vi.hoisted(() => {
  type ProjectRecord = { id: string; coOwnerIds?: unknown };

  let builderExists = true;
  let builderData: DocumentData = { handle: "builder-one", status: "active" };
  let ownedProjects: ProjectRecord[] = [];
  let intentData: DocumentData | null = null;
  let raceShare = false;

  const builderRef = {
    kind: "builder",
    path: "builders/builder-1",
    collection: (name: string) => ({
      kind: name === "projects" ? "projects" : "unknown",
      path: `builders/builder-1/${name}`,
    }),
  };
  const operationRef = {
    kind: "operation",
    path: "accountDeletionOperations/builder-1",
  };

  const projectSnapshot = () => ({
    docs: ownedProjects.map((project) => ({
      id: project.id,
      ref: {
        path: `builders/builder-1/projects/${project.id}`,
      },
      get: (field: string) =>
        field === "coOwnerIds" ? project.coOwnerIds : undefined,
    })),
  });

  const runTransaction = vi.fn(async (callback: (transaction: any) => any) => {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const builderUpdates: DocumentData[] = [];
      const operationSets: DocumentData[] = [];
      const transaction = {
        get: async (ref: { kind: string }) => {
          if (ref.kind === "builder") {
            return {
              exists: builderExists,
              data: () => ({ ...builderData }),
            };
          }
          if (ref.kind === "projects") {
            return projectSnapshot();
          }
          throw new Error(`Unexpected transaction read: ${ref.kind}`);
        },
        update: (ref: { kind: string }, data: DocumentData) => {
          if (ref.kind !== "builder") {
            throw new Error("Unexpected transaction update");
          }
          builderUpdates.push(data);
        },
        set: (ref: { kind: string }, data: DocumentData) => {
          if (ref.kind !== "operation") {
            throw new Error("Unexpected transaction set");
          }
          operationSets.push(data);
        },
      };

      const result = await callback(transaction);
      if (raceShare && attempt === 0) {
        raceShare = false;
        ownedProjects = [{ id: "shared-during-race", coOwnerIds: ["co-1"] }];
        continue;
      }
      for (const update of builderUpdates) {
        builderData = { ...builderData, ...update };
      }
      for (const operation of operationSets) {
        intentData = { ...operation };
      }
      return result;
    }
    throw new Error("Transaction retry limit exceeded");
  });

  return {
    fakeDb: {
      collection: (name: string) => ({
        doc: () =>
          name === "builders"
            ? builderRef
            : name === "accountDeletionOperations"
              ? operationRef
              : { kind: "unknown" },
      }),
      runTransaction,
    },
    setBuilder: (data: DocumentData, exists = true) => {
      builderExists = exists;
      builderData = { ...data };
      intentData = null;
    },
    setOwnedProjects: (projects: ProjectRecord[]) => {
      ownedProjects = projects.map((project) => ({ ...project }));
    },
    raceProjectShareBeforeCommit: () => {
      raceShare = true;
    },
    getBuilderData: () => builderData,
    getIntentData: () => intentData,
  };
});

import {
  AccountDeletionOwnershipError,
  beginAccountDeletion,
} from "@/account/deletion";
import { installAdminDb } from "@/test/adminNetworkFixture";

describe("beginAccountDeletion ownership barrier", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    installAdminDb(fakeDb);
    setBuilder({ handle: "builder-one", status: "active" });
    setOwnedProjects([]);
  });

  it("leaves the account active when a storage-owned Project has co-owners", async () => {
    setOwnedProjects([{ id: "shared-project", coOwnerIds: ["co-owner"] }]);

    await expect(
      beginAccountDeletion("builder-1", "builder-one"),
    ).rejects.toEqual(
      expect.objectContaining({
        projectIds: ["shared-project"],
      }),
    );
    expect(getBuilderData()).toMatchObject({ status: "active" });
    expect(getIntentData()).toBeNull();
  });

  it("can begin after the owner removes every co-owner", async () => {
    setOwnedProjects([{ id: "shared-project", coOwnerIds: ["co-owner"] }]);
    await expect(
      beginAccountDeletion("builder-1", "builder-one"),
    ).rejects.toBeInstanceOf(AccountDeletionOwnershipError);

    setOwnedProjects([{ id: "shared-project", coOwnerIds: [] }]);
    await expect(
      beginAccountDeletion("builder-1", "builder-one"),
    ).resolves.toMatchObject({
      uid: "builder-1",
      confirmedHandle: "builder-one",
    });
    expect(getBuilderData()).toMatchObject({ status: "deleting" });
    expect(getIntentData()).toMatchObject({
      uid: "builder-1",
      confirmedHandle: "builder-one",
    });
  });

  it("retries against a concurrent share and commits neither status nor intent", async () => {
    raceProjectShareBeforeCommit();

    await expect(
      beginAccountDeletion("builder-1", "builder-one"),
    ).rejects.toEqual(
      expect.objectContaining({
        projectIds: ["shared-during-race"],
      }),
    );
    expect(getBuilderData()).toMatchObject({ status: "active" });
    expect(getIntentData()).toBeNull();
  });

  it("fails closed on malformed co-owner authority without stranding the account", async () => {
    setOwnedProjects([{ id: "malformed-project", coOwnerIds: [42] }]);

    await expect(
      beginAccountDeletion("builder-1", "builder-one"),
    ).rejects.toBeInstanceOf(AccountDeletionOwnershipError);
    expect(getBuilderData()).toMatchObject({ status: "active" });
    expect(getIntentData()).toBeNull();
  });
});
