// oxlint-disable anti-slop/no-module-mocking -- route tests isolate auth, storage, and rate-limit boundaries.
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  addClick,
  builderGet,
  builderUpdate,
  clicksGet,
  getBuilderByHandle,
  getBuilderProjects,
  isProjectVisibleOnBuilderPage,
  resolveVisibleProjectIds,
  verifyAuth,
  enforce,
} = vi.hoisted(() => ({
  addClick: vi.fn(),
  builderGet: vi.fn(),
  builderUpdate: vi.fn(),
  clicksGet: vi.fn(),
  getBuilderByHandle: vi.fn(),
  getBuilderProjects: vi.fn(),
  isProjectVisibleOnBuilderPage: vi.fn(),
  resolveVisibleProjectIds: vi.fn(),
  verifyAuth: vi.fn(),
  enforce: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ verifyAuth }));
vi.mock("@/lib/rateLimit", () => ({
  enforce,
  ipIdentifier: vi.fn(() => "ip:test"),
}));
vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: {
    collection: vi.fn((name: string) => {
      if (name === "proof_clicks") {
        return {
          add: addClick,
          where: vi.fn(() => ({ get: clicksGet })),
        };
      }
      return {
        where: vi.fn(() => ({ limit: vi.fn(() => ({ get: builderGet })) })),
        doc: vi.fn(() => ({ get: builderGet, update: builderUpdate })),
      };
    }),
  },
}));
vi.mock("firebase-admin/firestore", () => ({
  FieldValue: {
    serverTimestamp: vi.fn(() => "SERVER_TIMESTAMP"),
    increment: vi.fn((value: number) => `INCREMENT_${value}`),
  },
}));
vi.mock("@/utils/logger", () => ({
  logger: { error: vi.fn(), warn: vi.fn() },
}));

import * as domainService from "@/services/domainService";
import * as workEntryService from "@/services/workEntryService";

vi.spyOn(domainService, "getBuilderByHandle").mockImplementation(
  getBuilderByHandle,
);
vi.spyOn(domainService, "getBuilderProjects").mockImplementation(
  getBuilderProjects,
);
vi.spyOn(domainService, "isProjectVisibleOnBuilderPage").mockImplementation(
  isProjectVisibleOnBuilderPage,
);
vi.spyOn(workEntryService, "resolveVisibleProjectIds").mockImplementation(
  resolveVisibleProjectIds,
);

const { GET, POST } = await import("../route");

type ClickBody = {
  type?: string;
  handle?: string;
  projectId?: string;
  projectTitle?: string;
  targetUrl?: string;
  channel?: string;
};

function postRequest(body: ClickBody): Request {
  return new Request("https://buffaloprojects.com/api/analytics/clicks", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function getRequest(handle = "jordan"): Request {
  return new Request(
    `https://buffaloprojects.com/api/analytics/clicks?handle=${handle}`,
  );
}

describe("/api/analytics/clicks", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    enforce.mockResolvedValue(null);
    verifyAuth.mockResolvedValue(null);
    addClick.mockResolvedValue(undefined);
    builderUpdate.mockResolvedValue(undefined);
    getBuilderByHandle.mockResolvedValue({
      uid: "builder-1",
      handle: "jordan",
      privacy: "public",
    });
    getBuilderProjects.mockResolvedValue([
      {
        id: "project-1",
        builderId: "builder-1",
        title: "Canonical project",
        description: "A public project",
        privacy: "public",
        githubRepoUrl: "https://github.com/canonical/project",
        projectUrl: "https://canonical.example/project",
      },
    ]);
    isProjectVisibleOnBuilderPage.mockReturnValue(true);
    resolveVisibleProjectIds.mockReturnValue(new Set(["project-1"]));
    builderGet.mockResolvedValue({
      empty: false,
      exists: true,
      data: () => ({ handle: "jordan" }),
      docs: [{ id: "builder-1", ref: { update: builderUpdate } }],
    });
    clicksGet.mockResolvedValue({
      docs: [
        { data: () => ({ type: "demo" }) },
        { data: () => ({ type: "github" }) },
        { data: () => ({ type: "github" }) },
        { data: () => ({ type: "share" }) },
      ],
    });
  });

  it("records a normalized click and increments only the matching builder counter", async () => {
    const response = await POST(
      postRequest({
        type: "github",
        handle: " Jordan ",
        projectId: "project-1",
        projectTitle: "Forged project title",
        targetUrl: "https://attacker.example/redirect",
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(addClick).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "github",
        handle: "jordan",
        projectId: "project-1",
        projectTitle: "Canonical project",
        targetUrl: "https://github.com/canonical/project",
      }),
    );
    expect(builderUpdate).toHaveBeenCalledWith({ githubClicks: "INCREMENT_1" });
  });

  it("rejects clicks for missing or private projects before writing", async () => {
    getBuilderProjects.mockResolvedValueOnce([]);

    const response = await POST(
      postRequest({
        type: "demo",
        handle: "jordan",
        projectId: "not-public-project",
        projectTitle: "Forged project",
        targetUrl: "https://attacker.example/redirect",
      }),
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Invalid click target" });
    expect(addClick).not.toHaveBeenCalled();
    expect(builderUpdate).not.toHaveBeenCalled();
  });

  it("rejects malformed JSON and invalid click payloads before writing", async () => {
    const invalidJson = new Request(
      "https://buffaloprojects.com/api/analytics/clicks",
      { method: "POST", body: "not-json" },
    );
    expect((await POST(invalidJson)).status).toBe(400);
    expect(
      (await POST(postRequest({ type: "unknown", handle: "jordan" }))).status,
    ).toBe(400);
    expect((await POST(postRequest({ type: "demo", handle: "" }))).status).toBe(
      400,
    );
    expect(addClick).not.toHaveBeenCalled();
  });

  it("honors the burst limiter before consuming the request body or storage", async () => {
    enforce.mockResolvedValueOnce(
      Response.json({ error: "Too many requests" }, { status: 429 }),
    );

    const response = await POST(
      postRequest({ type: "demo", handle: "jordan" }),
    );
    expect(response.status).toBe(429);
    expect(addClick).not.toHaveBeenCalled();
  });

  it("returns aggregate click stats only to the owning authenticated builder", async () => {
    verifyAuth.mockResolvedValue({ uid: "builder-1" });

    const response = await GET(getRequest());
    // SAFETY: this test exercises the route's documented aggregate stats shape.
    const body = (await response.json()) as {
      demoClicks: number;
      githubClicks: number;
      shareClicks: number;
      total: number;
    };

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(body).toEqual({
      demoClicks: 1,
      githubClicks: 2,
      supportingClicks: 0,
      contactClicks: 0,
      shareClicks: 1,
      total: 4,
    });
  });

  it("returns an empty safe result for an unowned handle and rejects anonymous reads", async () => {
    const unauthorized = await GET(getRequest());
    expect(unauthorized.status).toBe(401);

    verifyAuth.mockResolvedValue({ uid: "other-builder" });
    const missingHandle = await GET(
      new Request("https://buffaloprojects.com/api/analytics/clicks"),
    );
    expect(missingHandle.status).toBe(400);
    expect(missingHandle.headers.get("cache-control")).toBe(
      "private, no-store",
    );

    builderGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({ handle: "other" }),
    });
    const response = await GET(getRequest());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      demoClicks: 0,
      githubClicks: 0,
      supportingClicks: 0,
      contactClicks: 0,
      shareClicks: 0,
      total: 0,
    });
    expect(clicksGet).not.toHaveBeenCalled();
  });

  it("returns safe errors when analytics storage fails", async () => {
    addClick.mockRejectedValueOnce(new Error("Firestore unavailable"));
    const postResponse = await POST(
      postRequest({ type: "demo", handle: "jordan" }),
    );
    expect(postResponse.status).toBe(500);
    expect(await postResponse.json()).toEqual({
      error: "Failed to record click",
    });

    verifyAuth.mockResolvedValue({ uid: "builder-1" });
    builderGet.mockRejectedValueOnce(new Error("Firestore unavailable"));
    const getResponse = await GET(getRequest());
    expect(getResponse.status).toBe(500);
    expect(await getResponse.json()).toEqual({
      error: "Failed to fetch click stats",
    });
  });
});
