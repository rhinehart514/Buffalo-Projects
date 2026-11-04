import { describe, expect, it, vi } from "vitest";
import { GET } from "../../app/api/action-starters/[id]/starter/route";
import { listCatalog } from "./catalog";
import { createPublicStarterHandler } from "./downloads";
import type { OpportunityVerification, StarterArtifact } from "./contracts";
const opportunity = listCatalog()[0]!;
const context = { params: Promise.resolve({ id: opportunity.id }) };
const request = () =>
  new Request("http://localhost/api/action-starters/example/starter");
const verified: OpportunityVerification = {
  status: "verified",
  checkedAt: new Date().toISOString(),
  reasons: [],
  sources: [],
};
const artifact: StarterArtifact = {
  filename: "safe-starter.html",
  mimeType: "text/html; charset=utf-8",
  content: "<!doctype html><title>Working starter</title>",
  sha256: "abc",
  sourceIds: [],
  generatedAt: verified.checkedAt,
};
function setup() {
  const create = vi.fn(async () => artifact);
  return {
    create,
    handler: createPublicStarterHandler({
      limit: async () => ({ allowed: true }),
      get: () => opportunity,
      verify: async () => verified,
      create,
    }),
  };
}
describe("public starter authority and evidence gate", () => {
  it("actual exported route refuses an unknown opportunity without collecting or creating anything", async () => {
    expect(
      (
        await GET(request(), {
          params: Promise.resolve({ id: "definitely-no-such-opportunity" }),
        })
      ).status,
    ).toBe(404);
  });
  it("downloads only a freshly verified public artifact as a bounded attachment", async () => {
    const { handler, create } = setup();
    const response = await handler(request(), context);
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Disposition")).toContain(
      "attachment;",
    );
    expect(response.headers.get("Cache-Control")).toContain("no-store");
    expect(await response.text()).toBe(artifact.content);
    expect(create).toHaveBeenCalledWith(opportunity);
  });
  it("rejects unavailable or expired evidence before creating an artifact", async () => {
    for (const status of ["expired", "unavailable", "needs-review"] as const) {
      const create = vi.fn(async () => artifact);
      const handler = createPublicStarterHandler({
        limit: async () => ({ allowed: true }),
        get: () => opportunity,
        verify: async () => ({ ...verified, status }),
        create,
      });
      expect((await handler(request(), context)).status).toBe(409);
      expect(create).not.toHaveBeenCalled();
    }
  });
  it("preserves the rate-limit refusal without source reads", async () => {
    const get = vi.fn(() => opportunity);
    const limited = createPublicStarterHandler({
      limit: async () => ({
        allowed: false,
        response: new Response("limited", { status: 429 }),
      }),
      get,
    });
    expect((await limited(request(), context)).status).toBe(429);
    expect(get).not.toHaveBeenCalled();
    const fallback = createPublicStarterHandler({
      limit: async () => ({ allowed: false }),
    });
    expect((await fallback(request(), context)).status).toBe(429);
  });
  it("does not manufacture an empty download when data acquisition or verification fails", async () => {
    const handler = createPublicStarterHandler({
      limit: async () => ({ allowed: true }),
      get: () => opportunity,
      verify: async () => verified,
      create: async () => {
        throw new Error("source unavailable");
      },
    });
    const response = await handler(request(), context);
    expect(response.status).toBe(503);
    expect(response.headers.get("Cache-Control")).toContain("no-store");
    expect(await response.text()).toContain("no project was created");
  });
  it("rejects missing records without invoking the verifier", async () => {
    const verify = vi.fn(async () => verified);
    const handler = createPublicStarterHandler({
      limit: async () => ({ allowed: true }),
      get: () => undefined,
      verify,
    });
    expect((await handler(request(), context)).status).toBe(404);
    expect(verify).not.toHaveBeenCalled();
  });
});
