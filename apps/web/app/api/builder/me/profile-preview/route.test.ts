import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as publicReads from "@/composition/publicBuilderReads";
import type { PublicBuilderReadDependencies } from "@/composition/publicBuilderReads";
import * as domainService from "@/services/domainService";
import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
} from "@/test/adminNetworkFixture";
import type { BuilderReadModel } from "@/domain/builderContract";

import { GET } from "./route";

const now = new Date("2026-09-03T12:00:00.000Z");
const owner: BuilderReadModel = {
  uid: "builder-1",
  name: "Ada Builder",
  handle: "ada",
  email: "builder@example.org",
  track: "builder",
  role: "builder",
  mode: "solo",
  tags: [],
  privacy: "private",
  createdAt: now,
  lastActiveAt: now,
};
const url = "https://buffaloprojects.com/api/builder/me/profile-preview";

beforeEach(() => {
  installAdminNetworkFixture("builder-1", "builder@example.org");
});
afterEach(() => {
  vi.restoreAllMocks();
  restoreAdminNetworkFixture();
});

function request(authorized = true) {
  return new Request(url, {
    headers: authorized ? { Authorization: "Bearer token" } : {},
  });
}

function previewDependencies(): PublicBuilderReadDependencies {
  return {
    getBuilder: vi.fn(async () => owner),
    getProjects: vi.fn(async () => []),
    getProject: vi.fn(async () => null),
    getVouches: vi.fn(async () => []),
    getPublicWork: vi.fn(async () => []),
    getProjectWork: vi.fn(async () => []),
    getOwnerCredits: vi.fn(async () => []),
    getOrganizationCredits: vi.fn(async () => []),
  };
}

describe("GET /api/builder/me/profile-preview", () => {
  it("requires an active builder token", async () => {
    const response = await GET(request(false));
    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("returns 404 for a missing builder and 503 for unavailable projection", async () => {
    vi.spyOn(domainService, "getBuilder").mockResolvedValue(null);
    const missing = await GET(request());
    expect(missing.status).toBe(404);
    vi.restoreAllMocks();

    vi.spyOn(domainService, "getBuilder").mockResolvedValue(owner);
    vi.spyOn(publicReads, "resolveOwnerBuilderPreviewRecord").mockResolvedValue(
      { status: "unavailable", cause: "aggregates" },
    );
    const unavailable = await GET(request());
    expect(unavailable.status).toBe(503);
  });

  it("returns only the owner's projected profile", async () => {
    const found = await publicReads.resolveOwnerBuilderPreviewRecord(
      {
        uid: owner.uid,
        handle: owner.handle,
        siteUrl: "https://buffaloprojects.com",
      },
      previewDependencies(),
    );
    expect(found.status).toBe("found");
    vi.spyOn(domainService, "getBuilder").mockResolvedValue(owner);
    const resolve = vi
      .spyOn(publicReads, "resolveOwnerBuilderPreviewRecord")
      .mockResolvedValue(found);
    const response = await GET(request());
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    const body = await response.json();
    expect(body.profile.builder.handle).toBe("ada");
    expect(body.profile.projects).toEqual([]);
    expect(resolve).toHaveBeenCalledWith(
      expect.objectContaining({ uid: "builder-1", handle: "ada" }),
    );
  });
});
