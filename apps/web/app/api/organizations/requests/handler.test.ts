import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/services/firebaseAdmin", () => ({ adminDb: {}, adminAuth: {} }));
vi.mock("@/lib/http/requestRateLimit", () => ({
  enforceApiRateLimit: vi.fn(),
}));
vi.mock("@/organizations/capabilities", () => ({
  listPublicOrganizationProjections: vi.fn(),
}));
vi.mock("@/organizations/repository", () => ({
  createOrganizationRepository: () => ({ getBySlug: vi.fn() }),
}));
vi.mock("@/organizations/claimRequests", () => ({
  createOrganizationClaimRequestStore: () => ({}),
  OrganizationClaimRequestError: class extends Error {},
}));

import { createOrganizationRequestHandler } from "./handler";

const authenticate = vi.fn();
const rateLimit = vi.fn();
const listPublic = vi.fn();
const getBySlug = vi.fn();
const createPending = vi.fn();
const getForSubject = vi.fn();
const handler = () =>
  createOrganizationRequestHandler({
    authenticate,
    rateLimit,
    listPublic,
    repository: { getBySlug } as never,
    store: { createPending, getForSubject } as never,
  });
const request = (
  body: object = {
    name: "Example Workshop",
    website: "https://example.org",
    reason: "I am the director of this organization.",
  },
) =>
  new Request("http://localhost/api/organizations/requests", {
    method: "POST",
    body: JSON.stringify(body),
  });

beforeEach(() => {
  vi.resetAllMocks();
  authenticate.mockResolvedValue({
    uid: "person-1",
    email: "person@example.org",
    emailVerified: true,
  });
  rateLimit.mockResolvedValue({ allowed: true });
  listPublic.mockResolvedValue([]);
  getBySlug.mockResolvedValue(null);
  getForSubject.mockResolvedValue(null);
  createPending.mockResolvedValue({
    created: true,
    request: { id: "request-1" },
  });
});

describe("organization addition requests", () => {
  it("requires a verified account before writing", async () => {
    authenticate.mockResolvedValue(null);
    expect((await handler()(request())).status).toBe(401);
    authenticate.mockResolvedValue({
      uid: "person-1",
      email: "person@example.org",
      emailVerified: false,
    });
    expect((await handler()(request())).status).toBe(403);
    expect(createPending).not.toHaveBeenCalled();
  });
  it("saves an inactive, unclaimed candidate to the existing review flow using server identity", async () => {
    expect((await handler()(request())).status).toBe(201);
    expect(createPending).toHaveBeenCalledWith(
      expect.objectContaining({
        claimantSubjectId: "person-1",
        claimantEmail: "person@example.org",
        organization: expect.objectContaining({
          lifecycle: "inactive",
          stewardship: "unclaimed",
          identityState: "provisional",
        }),
        evidenceUrls: ["https://example.org"],
      }),
    );
  });
  it("directs an existing name or alias to its public record instead of duplicating it", async () => {
    listPublic.mockResolvedValue([
      {
        organization: {
          displayName: "Workshop Incorporated",
          aliases: ["Example Workshop"],
          slug: "workshop",
        },
      },
    ]);
    const response = await handler()(request());
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({
      href: "/organizations/workshop",
    });
    expect(createPending).not.toHaveBeenCalled();
  });
  it("returns the same pending request on a repeated submission", async () => {
    getForSubject.mockResolvedValue({ status: "pending", id: "request-1" });
    expect(await (await handler()(request())).json()).toMatchObject({
      status: "pending",
      requestId: "request-1",
    });
    expect(createPending).not.toHaveBeenCalled();
  });
  it("rejects unsafe websites and client-supplied authority", async () => {
    expect(
      (
        await handler()(
          request({
            name: "Example",
            website: "javascript:alert(1)",
            reason: "I am the director.",
          }),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await handler()(
          request({
            name: "Example",
            website: "https://example.org",
            reason: "I am the director.",
            claimantSubjectId: "other",
          }),
        )
      ).status,
    ).toBe(400);
    expect(createPending).not.toHaveBeenCalled();
  });
  it("reports write failures rather than claiming submission succeeded", async () => {
    createPending.mockRejectedValue(new Error("offline"));
    expect((await handler()(request())).status).toBe(503);
  });
});

describe("organization request lifecycle", () => {
  it("keeps additions private and pending without issuing authority from the request handler", async () => {
    const response = await handler()(request());
    expect(response.status).toBe(201);
    const input = createPending.mock.calls[0]?.[0];
    expect(input.organizationId).toMatch(/^requested-[a-f0-9]{24}$/);
    expect(input.organizationSlug).toBe("example-workshop");
    expect(input.organizationRevision).toBe(0);
    expect(input.organization).toMatchObject({
      id: input.organizationId,
      slug: "example-workshop",
      lifecycle: "inactive",
    });
    expect(input).not.toHaveProperty("grant");
    expect(input).not.toHaveProperty("role");
    expect(await response.json()).not.toHaveProperty("organization");
  });
  it("does not replace an approved addition request", async () => {
    getForSubject.mockResolvedValue({ status: "approved", id: "request-1" });
    expect((await handler()(request())).status).toBe(409);
    expect(createPending).not.toHaveBeenCalled();
  });
});
