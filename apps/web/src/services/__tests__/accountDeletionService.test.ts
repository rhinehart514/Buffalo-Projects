import { beforeEach, describe, expect, it, vi } from "vitest";

type FakeRef = {
  path: string;
  listCollections: () => Promise<FakeCollection[]>;
};

type FakeCollection = {
  doc: (id: string) => FakeRef;
  where: (
    field: string,
    operator: string,
    value: string,
  ) => { get: () => Promise<{ docs: Array<{ ref: FakeRef }> }> };
  listDocuments: () => Promise<FakeRef[]>;
};

const {
  fakeDb,
  deletedPaths,
  queryCalls,
  setLinkedDocuments,
  setBuilderChildren,
} = vi.hoisted(() => {
  const deletedPaths: string[] = [];
  const queryCalls: string[] = [];
  const linkedDocuments = new Map<string, FakeRef[]>();
  const rootRefs = new Map<string, FakeRef>();
  const builderChildren: FakeCollection[] = [];

  const makeRef = (path: string): FakeRef => ({
    path,
    listCollections: async () =>
      path === "builders/builder-1" ? builderChildren : [],
  });

  const makeCollection = (name: string): FakeCollection => ({
    doc: (id) => {
      const path = `${name}/${id}`;
      const existing = rootRefs.get(path);
      if (existing) {
        return existing;
      }
      const ref = makeRef(path);
      rootRefs.set(path, ref);
      return ref;
    },
    where: (field, _operator, _value) => ({
      get: async () => ({
        docs: (linkedDocuments.get(`${name}.${field}`) ?? []).map((ref) => ({
          ref,
        })),
      }),
    }),
    listDocuments: async () => [],
  });

  const fakeDb = {
    collection: (name: string) => {
      const collection = makeCollection(name);
      const originalWhere = collection.where;
      collection.where = (field, operator, value) => {
        queryCalls.push(`${name}.${field}`);
        return originalWhere(field, operator, value);
      };
      return collection;
    },
    batch: () => ({
      delete: (ref: FakeRef) => {
        deletedPaths.push(ref.path);
      },
      commit: async () => undefined,
    }),
  };

  return {
    fakeDb,
    deletedPaths,
    queryCalls,
    setLinkedDocuments: (key: string, refs: FakeRef[]) => {
      linkedDocuments.set(key, refs);
    },
    setBuilderChildren: (children: FakeCollection[]) => {
      builderChildren.splice(0, builderChildren.length, ...children);
    },
    makeRef,
  };
});
vi.mock("@/services/firebaseAdmin", () => ({ adminDb: fakeDb }));

import { deleteAccountData } from "../accountDeletionService";

function childCollection(path: string, refs: FakeRef[]): FakeCollection {
  return {
    doc: (id) => ({
      path: `${path}/${id}`,
      listCollections: async () => [],
    }),
    where: () => ({ get: async () => ({ docs: [] }) }),
    listDocuments: async () => refs,
  };
}

describe("deleteAccountData", () => {
  beforeEach(() => {
    deletedPaths.splice(0, deletedPaths.length);
    queryCalls.splice(0, queryCalls.length);
    setBuilderChildren([
      childCollection("builders/builder-1/projects", [
        {
          path: "builders/builder-1/projects/project-1",
          listCollections: async () => [],
        },
      ]),
    ]);
  });

  it("removes account trees and explicit UID links without touching unrelated records", async () => {
    setLinkedDocuments("vouches.builderId", [
      { path: "vouches/owned-vouch", listCollections: async () => [] },
    ]);
    setLinkedDocuments("vouchTokens.builderId", [
      { path: "vouchTokens/owned-token", listCollections: async () => [] },
    ]);
    setLinkedDocuments("project_invites.ownerId", [
      { path: "project_invites/owned-invite", listCollections: async () => [] },
    ]);
    setLinkedDocuments("contribution_requests.requesterId", [
      {
        path: "contribution_requests/owned-request",
        listCollections: async () => [],
      },
    ]);

    await deleteAccountData("builder-1", "builder-one");

    expect(deletedPaths).toEqual(
      expect.arrayContaining([
        "builders/builder-1",
        "builders/builder-1/projects/project-1",
        "users/builder-1",
        "builderSearchIndex/builder-1",
        "handleIndex/builder-one",
        "vouches/owned-vouch",
        "vouchTokens/owned-token",
        "project_invites/owned-invite",
        "contribution_requests/owned-request",
      ]),
    );
    expect(deletedPaths).not.toContain("vouches/unrelated-vouch");
  });

  it("queries the current token, invite, contribution, and notification ownership links", async () => {
    await deleteAccountData("builder-1", "builder-one");

    expect(queryCalls).toEqual(
      expect.arrayContaining([
        "vouches.builderId",
        "vouchTokens.builderId",
        "project_invites.ownerId",
        "project_invites.inviterId",
        "project_invites.inviteeId",
        "project_invites.acceptedBy",
        "contribution_requests.requesterId",
        "notifications.userId",
        "notificationDeliveries.recipientBuilderId",
        "scheduledNotifications.recipientBuilderId",
      ]),
    );
  });
});
