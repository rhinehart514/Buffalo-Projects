import { describe, expect, it } from "vitest";

import type { Firestore } from "firebase-admin/firestore";

import {
  createOrganizationClaimRequestStore,
  organizationClaimRequestId,
} from "./claimRequests";

interface StoredDocument {
  readonly id: string;
  readonly data: Record<string, unknown>;
}

function fakeFirestore() {
  const documents = new Map<string, StoredDocument>();
  const db = {
    collection: (collection: string) => ({
      doc: (id: string) => {
        const key = `${collection}/${id}`;
        return {
          id,
          path: key,
          get: async () => {
            const document = documents.get(key);
            return {
              id,
              exists: Boolean(document),
              data: () => document?.data,
            };
          },
        };
      },
    }),
    runTransaction: async (callback: (transaction: unknown) => unknown) => {
      const transaction = {
        get: async (ref: { path: string; id: string }) => {
          const document = documents.get(ref.path);
          return {
            id: ref.id,
            exists: Boolean(document),
            data: () => document?.data,
          };
        },
        create: (
          ref: { path: string; id: string },
          data: Record<string, unknown>,
        ) => {
          documents.set(ref.path, { id: ref.id, data });
        },
      };
      return callback(transaction);
    },
  } as unknown as Firestore;
  return { db, documents };
}

describe("Organization claim request store", () => {
  it("uses a stable subject/resource key and idempotently keeps one pending request", async () => {
    const { db, documents } = fakeFirestore();
    const store = createOrganizationClaimRequestStore(db);
    const input = {
      organizationId: "organization:test",
      organizationSlug: "test-organization",
      organizationRevision: 0,
      claimantSubjectId: "person-1",
      claimantEmail: "person@example.org",
      reason: "I represent and maintain this Organization",
      evidenceUrls: ["https://example.org/about"],
      now: "2026-09-02T12:30:00.000Z",
    } as const;

    const first = await store.createPending(input);
    const second = await store.createPending(input);

    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(second.request.id).toBe(
      organizationClaimRequestId("organization:test", "person-1"),
    );
    expect(documents.size).toBe(1);
    expect([...documents.values()][0]?.data).not.toHaveProperty("grant");
    expect(first.request.claimantEmailVerified).toBe(true);
  });

  it("does not allow a reviewed request to be silently replaced", async () => {
    const { db, documents } = fakeFirestore();
    const store = createOrganizationClaimRequestStore(db);
    const input = {
      organizationId: "organization:test",
      organizationSlug: "test-organization",
      organizationRevision: 0,
      claimantSubjectId: "person-1",
      claimantEmail: "person@example.org",
      reason: "I represent and maintain this Organization",
      evidenceUrls: [],
      now: "2026-09-02T12:30:00.000Z",
    } as const;
    const first = await store.createPending(input);
    const reviewed = {
      ...first.request,
      status: "approved" as const,
      reviewedAt: "2026-09-02T13:00:00.000Z",
      reviewedBy: "reviewer-1",
      updatedAt: "2026-09-02T13:00:00.000Z",
      revision: 2,
    };
    const path = `organizationClaimRequestsV1/${first.request.id}`;
    documents.set(path, { id: first.request.id, data: reviewed });

    await expect(store.createPending(input)).rejects.toMatchObject({
      code: "already_exists",
    });
  });
});
