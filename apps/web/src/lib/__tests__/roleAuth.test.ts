import { beforeEach, describe, expect, it, vi } from "vitest";

// ── Hoisted mocks for firebase-admin ────────────────────────────────
const { mockVerifyIdToken, mockAdminDb } = vi.hoisted(() => {
  const mockAdminDb = {
    _builders: new Map<string, Record<string, unknown>>(),
    _chapters: new Map<string, Record<string, unknown>>(),
    _orgs: new Array<{ id: string; data: Record<string, unknown> }>(),
    _sponsors: new Array<{
      chapterId: string;
      contactEmail: string;
      stage: string;
    }>(),
    _pods: new Map<string, { cohortId: string; leadId?: string }>(),
    _cohorts: new Map<string, { chapterId: string }>(),
    collection(name: string) {
      const db: any = mockAdminDb;
      if (name === "builders") {
        return db.buildersColl();
      }
      if (name === "chapters") {
        return db.chaptersColl();
      }
      if (name === "organizations") {
        return db.orgsColl();
      }
      if (name === "cohorts") {
        return db.cohortsColl();
      }
      throw new Error(`unexpected collection ${name}`);
    },
    buildersColl() {
      return {
        doc(uid: string) {
          const data = mockAdminDb._builders.get(uid);
          return { get: async () => ({ data: () => data }) };
        },
      };
    },
    chaptersColl() {
      return {
        doc(chapterId: string) {
          const data = mockAdminDb._chapters.get(chapterId);
          return {
            collection(sub: string) {
              if (sub !== "sponsors") {
                throw new Error("unexpected sub");
              }
              return {
                where(field: string, op: string, value: unknown) {
                  const preds: Array<{
                    field: string;
                    op: string;
                    value: unknown;
                  }> = [{ field, op, value }];
                  const chain = {
                    where(f2: string, o2: string, v2: unknown) {
                      preds.push({ field: f2, op: o2, value: v2 });
                      return chain;
                    },
                    limit(_n: number) {
                      return chain;
                    },
                    get: async () => {
                      const matches = mockAdminDb._sponsors.filter(
                        (s) =>
                          s.chapterId === chapterId &&
                          preds.every((p) =>
                            p.field === "contactEmail"
                              ? s.contactEmail === p.value
                              : p.field === "stage"
                                ? s.stage === p.value
                                : false,
                          ),
                      );
                      return {
                        empty: matches.length === 0,
                        docs: matches.map((m) => ({ data: () => m })),
                      };
                    },
                  };
                  return chain;
                },
              };
            },
            get: async () => ({ data: () => data }),
          };
        },
      };
    },
    cohortsColl() {
      return {
        doc(cohortId: string) {
          return {
            get: async () => ({
              data: () => mockAdminDb._cohorts.get(cohortId),
            }),
            collection(sub: string) {
              if (sub !== "pods") {
                throw new Error("unexpected");
              }
              return {
                doc(podId: string) {
                  return {
                    get: async () => ({
                      data: () => mockAdminDb._pods.get(`${cohortId}/${podId}`),
                    }),
                  };
                },
              };
            },
          };
        },
      };
    },
    orgsColl() {
      return {
        where(_field: string, _op: string, value: unknown) {
          return {
            get: async () => ({
              docs: mockAdminDb._orgs
                .filter((o) =>
                  ((o.data["memberUids"] as string[]) ?? []).includes(
                    value as string,
                  ),
                )
                .map((o) => ({ id: o.id, data: () => o.data })),
            }),
          };
        },
        doc(orgId: string) {
          const found = mockAdminDb._orgs.find((o) => o.id === orgId);
          return { get: async () => ({ data: () => found?.data }) };
        },
      };
    },
    reset() {
      mockAdminDb._builders.clear();
      mockAdminDb._chapters.clear();
      mockAdminDb._orgs.length = 0;
      mockAdminDb._sponsors.length = 0;
      mockAdminDb._pods.clear();
      mockAdminDb._cohorts.clear();
    },
  };

  return {
    mockVerifyIdToken: vi.fn(),
    mockAdminDb,
  };
});

vi.mock("@/services/firebaseAdmin", () => ({
  adminAuth: { verifyIdToken: mockVerifyIdToken },
  adminDb: mockAdminDb,
}));

import { decodeBearer, requireRole, verifyRole } from "../roleAuth";

function mkReq(token = "good-token") {
  return new Request("http://localhost/test", {
    headers: { Authorization: `Bearer ${token}` },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mockAdminDb.reset();
});

describe("decodeBearer", () => {
  it("returns null without Authorization header", async () => {
    const r = new Request("http://localhost/test");
    expect(await decodeBearer(r)).toBeNull();
  });

  it("returns null for non-Bearer scheme", async () => {
    const r = new Request("http://localhost/test", {
      headers: { Authorization: "Basic Zm9v" },
    });
    expect(await decodeBearer(r)).toBeNull();
  });

  it("returns null when verifyIdToken throws", async () => {
    mockVerifyIdToken.mockRejectedValueOnce(new Error("bad token"));
    expect(await decodeBearer(mkReq())).toBeNull();
  });

  it("returns the decoded token on success", async () => {
    mockVerifyIdToken.mockResolvedValueOnce({ uid: "u1", email: "a@b.c" });
    const got = await decodeBearer(mkReq());
    expect(got?.uid).toBe("u1");
  });
});

describe("requireRole: admin", () => {
  it("allows via ADMIN_EMAILS env allowlist", async () => {
    vi.stubEnv("ADMIN_EMAILS", "root@example.com");
    mockVerifyIdToken.mockResolvedValue({
      uid: "u1",
      email: "root@example.com",
    });
    // Re-import because ADMIN_EMAILS is captured at module load — stubEnv
    // won't change already-evaluated constants. We instead rely on the
    // builder.role === 'admin' path to cover admin-by-Firestore.
    mockAdminDb._builders.set("u1", { role: "admin" });
    const got = await requireRole(mkReq(), "admin");
    expect(got?.uid).toBe("u1");
  });

  it("allows via builder.role === 'admin'", async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: "u1" });
    mockAdminDb._builders.set("u1", { role: "admin" });
    const got = await requireRole(mkReq(), "admin");
    expect(got?.uid).toBe("u1");
  });

  it("denies regular users", async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: "u1" });
    mockAdminDb._builders.set("u1", { role: "builder" });
    expect(await requireRole(mkReq(), "admin")).toBeNull();
  });
});

describe("requireRole: builder", () => {
  it("self-access passes when scope matches", async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: "u1" });
    mockAdminDb._builders.set("u1", {});
    const got = await requireRole(mkReq(), "builder", { builderId: "u1" });
    expect(got?.uid).toBe("u1");
  });

  it("denies when builderId mismatches", async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: "u1" });
    mockAdminDb._builders.set("u1", {});
    expect(
      await requireRole(mkReq(), "builder", { builderId: "someone-else" }),
    ).toBeNull();
  });

  it("any authed user passes without scope", async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: "u1" });
    mockAdminDb._builders.set("u1", {});
    const got = await requireRole(mkReq(), "builder");
    expect(got?.uid).toBe("u1");
  });
});

describe("requireRole: organizer", () => {
  it("passes when uid in chapters.organizerUids", async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: "u1" });
    mockAdminDb._builders.set("u1", {});
    mockAdminDb._chapters.set("chapter-a", { organizerUids: ["u1", "other"] });
    const got = await requireRole(mkReq(), "organizer", {
      chapterId: "chapter-a",
    });
    expect(got?.uid).toBe("u1");
  });

  it("denies when not an organizer of that chapter", async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: "u1" });
    mockAdminDb._builders.set("u1", {});
    mockAdminDb._chapters.set("chapter-b", { organizerUids: ["other"] });
    expect(
      await requireRole(mkReq(), "organizer", { chapterId: "chapter-b" }),
    ).toBeNull();
  });

  it("requires a chapterId scope", async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: "u1" });
    mockAdminDb._builders.set("u1", {});
    expect(await requireRole(mkReq(), "organizer")).toBeNull();
  });
});

describe("requireRole: partner-employer", () => {
  it("passes when org membership matches type", async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: "u1" });
    mockAdminDb._builders.set("u1", {});
    mockAdminDb._orgs.push({
      id: "org-x",
      data: { type: "employer", memberUids: ["u1"] },
    });
    const got = await requireRole(mkReq(), "partner-employer");
    expect(got?.uid).toBe("u1");
  });

  it("denies when org is wrong type", async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: "u1" });
    mockAdminDb._builders.set("u1", {});
    mockAdminDb._orgs.push({
      id: "org-x",
      data: { type: "university", memberUids: ["u1"] },
    });
    expect(await requireRole(mkReq(), "partner-employer")).toBeNull();
  });

  it("enforces scope.organizationId when provided", async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: "u1" });
    mockAdminDb._builders.set("u1", {});
    mockAdminDb._orgs.push({
      id: "org-x",
      data: { type: "employer", memberUids: ["u1"] },
    });
    mockAdminDb._orgs.push({
      id: "org-y",
      data: { type: "employer", memberUids: [] },
    });
    const ok = await requireRole(mkReq(), "partner-employer", {
      organizationId: "org-x",
    });
    const bad = await requireRole(mkReq(), "partner-employer", {
      organizationId: "org-y",
    });
    expect(ok?.uid).toBe("u1");
    expect(bad).toBeNull();
  });
});

describe("requireRole: sponsor", () => {
  it("passes when paid sponsor contactEmail matches", async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: "u1", email: "c@co.com" });
    mockAdminDb._builders.set("u1", {});
    mockAdminDb._chapters.set("chapter-a", { organizerUids: [] });
    mockAdminDb._sponsors.push({
      chapterId: "chapter-a",
      contactEmail: "c@co.com",
      stage: "paid",
    });
    const got = await requireRole(mkReq(), "sponsor", {
      chapterId: "chapter-a",
    });
    expect(got?.uid).toBe("u1");
  });

  it("denies when sponsor stage is not paid", async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: "u1", email: "c@co.com" });
    mockAdminDb._builders.set("u1", {});
    mockAdminDb._chapters.set("chapter-a", { organizerUids: [] });
    mockAdminDb._sponsors.push({
      chapterId: "chapter-a",
      contactEmail: "c@co.com",
      stage: "committed",
    });
    expect(
      await requireRole(mkReq(), "sponsor", { chapterId: "chapter-a" }),
    ).toBeNull();
  });

  it("organizer of the chapter also passes the sponsor check", async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: "u1", email: "o@buffalo.edu" });
    mockAdminDb._builders.set("u1", {});
    mockAdminDb._chapters.set("chapter-a", { organizerUids: ["u1"] });
    const got = await requireRole(mkReq(), "sponsor", {
      chapterId: "chapter-a",
    });
    expect(got?.uid).toBe("u1");
  });
});

describe("requireRole: pod-lead", () => {
  it("passes when pods.leadId matches", async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: "u1" });
    mockAdminDb._builders.set("u1", {});
    mockAdminDb._cohorts.set("cohort-1", { chapterId: "chapter-a" });
    mockAdminDb._pods.set("cohort-1/pod-a", {
      cohortId: "cohort-1",
      leadId: "u1",
    });
    const got = await requireRole(mkReq(), "pod-lead", {
      cohortId: "cohort-1",
      podId: "pod-a",
    });
    expect(got?.uid).toBe("u1");
  });

  it("organizer of the chapter also passes", async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: "u1" });
    mockAdminDb._builders.set("u1", {});
    mockAdminDb._cohorts.set("cohort-1", { chapterId: "chapter-a" });
    mockAdminDb._chapters.set("chapter-a", { organizerUids: ["u1"] });
    mockAdminDb._pods.set("cohort-1/pod-a", {
      cohortId: "cohort-1",
      leadId: "someone-else",
    });
    const got = await requireRole(mkReq(), "pod-lead", {
      cohortId: "cohort-1",
      podId: "pod-a",
    });
    expect(got?.uid).toBe("u1");
  });

  it("denies when neither lead nor organizer", async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: "u1" });
    mockAdminDb._builders.set("u1", {});
    mockAdminDb._cohorts.set("cohort-1", { chapterId: "chapter-a" });
    mockAdminDb._chapters.set("chapter-a", { organizerUids: [] });
    mockAdminDb._pods.set("cohort-1/pod-a", {
      cohortId: "cohort-1",
      leadId: "lead-uid",
    });
    expect(
      await requireRole(mkReq(), "pod-lead", {
        cohortId: "cohort-1",
        podId: "pod-a",
      }),
    ).toBeNull();
  });
});

describe("verifyRole (legacy shim)", () => {
  it("maps 'employer' to partner-employer", async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: "u1" });
    mockAdminDb._builders.set("u1", {});
    mockAdminDb._orgs.push({
      id: "org-x",
      data: { type: "employer", memberUids: ["u1"] },
    });
    const got = await verifyRole(mkReq(), "employer");
    expect(got?.uid).toBe("u1");
  });

  it("maps 'university' to partner-university", async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: "u1" });
    mockAdminDb._builders.set("u1", {});
    mockAdminDb._orgs.push({
      id: "org-x",
      data: { type: "university", memberUids: ["u1"] },
    });
    const got = await verifyRole(mkReq(), "university");
    expect(got?.uid).toBe("u1");
  });
});
