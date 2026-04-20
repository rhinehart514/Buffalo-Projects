import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockAdminAuth, mockAdminDb } = vi.hoisted(() => {
  const state = {
    builders: new Map<string, Record<string, unknown>>(),
    chapters: [] as Array<{ id: string; organizerUids: string[] }>,
    orgs: [] as Array<{
      id: string;
      type: string;
      memberUids: string[];
    }>,
    pods: [] as Array<{ id: string; leadId: string }>,
    users: new Map<
      string,
      { email?: string; customClaims?: Record<string, unknown> }
    >(),
  };

  const mockAdminAuth = {
    getUser: vi.fn(async (uid: string) => state.users.get(uid) ?? { uid }),
    setCustomUserClaims: vi.fn(
      async (uid: string, claims: Record<string, unknown>) => {
        const existing = state.users.get(uid) ?? { email: undefined };
        state.users.set(uid, { ...existing, customClaims: claims });
      },
    ),
  };

  const runTransaction = async <T>(
    fn: (tx: {
      get: (ref: { get: () => Promise<unknown> }) => Promise<unknown>;
      update: (
        ref: { update: (p: Record<string, unknown>) => Promise<void> },
        patch: Record<string, unknown>,
      ) => void;
    }) => Promise<T>,
  ) => {
    const updates: Array<() => Promise<void>> = [];
    const tx = {
      get: async (ref: { get: () => Promise<unknown> }) => ref.get(),
      update: (
        ref: { update: (p: Record<string, unknown>) => Promise<void> },
        patch: Record<string, unknown>,
      ) => {
        updates.push(() => ref.update(patch));
      },
    };
    const result = await fn(tx);
    for (const u of updates) {
      await u();
    }
    return result;
  };

  const mockAdminDb = {
    _state: state,
    runTransaction,
    collection(name: string) {
      if (name === "builders") {
        return {
          doc(uid: string) {
            return {
              get: async () => ({ data: () => state.builders.get(uid) }),
              set: async (
                patch: Record<string, unknown>,
                opts?: { merge?: boolean },
              ) => {
                const prev = state.builders.get(uid) ?? {};
                state.builders.set(
                  uid,
                  opts?.merge ? { ...prev, ...patch } : patch,
                );
              },
              update: async (patch: Record<string, unknown>) => {
                const prev = state.builders.get(uid) ?? {};
                state.builders.set(uid, { ...prev, ...patch });
              },
            };
          },
        };
      }
      if (name === "chapters") {
        return {
          where(_field: string, _op: string, value: unknown) {
            return {
              get: async () => ({
                docs: state.chapters
                  .filter((c) => c.organizerUids.includes(value as string))
                  .map((c) => ({
                    id: c.id,
                    data: () => ({ organizerUids: c.organizerUids }),
                  })),
              }),
            };
          },
          doc(chapterId: string) {
            return {
              get: async () => {
                const c = state.chapters.find((x) => x.id === chapterId);
                return {
                  exists: Boolean(c),
                  data: () =>
                    c ? { organizerUids: c.organizerUids } : undefined,
                };
              },
              update: async (patch: Record<string, unknown>) => {
                const c = state.chapters.find((x) => x.id === chapterId);
                if (c && Array.isArray(patch["organizerUids"])) {
                  c.organizerUids = patch["organizerUids"] as string[];
                }
              },
            };
          },
        };
      }
      if (name === "organizations") {
        return {
          where(_field: string, _op: string, value: unknown) {
            return {
              get: async () => ({
                docs: state.orgs
                  .filter((o) => o.memberUids.includes(value as string))
                  .map((o) => ({
                    id: o.id,
                    data: () => ({ type: o.type, memberUids: o.memberUids }),
                  })),
              }),
            };
          },
        };
      }
      throw new Error(`unexpected collection ${name}`);
    },
    collectionGroup(name: string) {
      if (name !== "pods") {
        throw new Error("unexpected group");
      }
      return {
        where(_field: string, _op: string, value: unknown) {
          return {
            get: async () => ({
              docs: state.pods
                .filter((p) => p.leadId === value)
                .map((p) => ({ id: p.id, data: () => ({ leadId: p.leadId }) })),
            }),
          };
        },
      };
    },
  };

  return { mockAdminAuth, mockAdminDb };
});

vi.mock("@/services/firebaseAdmin", () => ({
  adminAuth: mockAdminAuth,
  adminDb: mockAdminDb,
}));

vi.mock("@/utils/logger", () => ({ logger: { warn: vi.fn(), info: vi.fn() } }));

import {
  grantOrganizerRole,
  refreshClaims,
  revokeOrganizerRole,
} from "../authClaimsService";

beforeEach(() => {
  vi.clearAllMocks();
  const s = (mockAdminDb as { _state: Record<string, unknown> })._state as {
    builders: Map<string, Record<string, unknown>>;
    chapters: Array<{ id: string; organizerUids: string[] }>;
    orgs: Array<{ id: string; type: string; memberUids: string[] }>;
    pods: Array<{ id: string; leadId: string }>;
    users: Map<string, { email?: string }>;
  };
  s.builders.clear();
  s.chapters.length = 0;
  s.orgs.length = 0;
  s.pods.length = 0;
  s.users.clear();
});

describe("refreshClaims", () => {
  it("writes admin when builder.role is admin", async () => {
    const s = (mockAdminDb as any)._state;
    s.builders.set("u1", { role: "admin", chapterId: "buffalo-flagship" });
    const out = await refreshClaims("u1");
    expect(out.admin).toBe(true);
    expect(out.chapterId).toBe("buffalo-flagship");
    expect(mockAdminAuth.setCustomUserClaims).toHaveBeenCalledWith("u1", out);
  });

  it("writes organizerOf and partner splits", async () => {
    const s = (mockAdminDb as any)._state;
    s.builders.set("u1", { chapterId: "chap-a" });
    s.chapters.push({ id: "chap-a", organizerUids: ["u1"] });
    s.orgs.push({ id: "uni-a", type: "university", memberUids: ["u1"] });
    s.orgs.push({ id: "emp-a", type: "employer", memberUids: ["u1"] });

    const out = await refreshClaims("u1");
    expect(out.organizerOf).toEqual(["chap-a"]);
    expect(out.partnerUniversityOf).toEqual(["uni-a"]);
    expect(out.partnerEmployerOf).toEqual(["emp-a"]);
    expect(out.admin).toBeUndefined();
  });

  it("is idempotent (running twice yields same claims)", async () => {
    const s = (mockAdminDb as any)._state;
    s.builders.set("u1", { chapterId: "chap-a" });
    s.chapters.push({ id: "chap-a", organizerUids: ["u1"] });

    const first = await refreshClaims("u1");
    const second = await refreshClaims("u1");
    expect(second).toEqual(first);
  });
});

describe("grantOrganizerRole / revokeOrganizerRole", () => {
  it("grant adds uid and refreshes claims", async () => {
    const s = (mockAdminDb as any)._state;
    s.chapters.push({ id: "chap-a", organizerUids: [] });
    s.builders.set("u1", {});

    const claims = await grantOrganizerRole("u1", "chap-a");
    expect(s.chapters[0].organizerUids).toContain("u1");
    expect(claims.organizerOf).toEqual(["chap-a"]);
  });

  it("grant on missing chapter throws", async () => {
    await expect(grantOrganizerRole("u1", "nope")).rejects.toThrow();
  });

  it("revoke removes uid and clears organizerOf", async () => {
    const s = (mockAdminDb as any)._state;
    s.chapters.push({ id: "chap-a", organizerUids: ["u1"] });
    s.builders.set("u1", {});

    const claims = await revokeOrganizerRole("u1", "chap-a");
    expect(s.chapters[0].organizerUids).not.toContain("u1");
    expect(claims.organizerOf).toBeUndefined();
  });
});
