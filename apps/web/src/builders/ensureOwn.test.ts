import { describe, expect, it } from "vitest";

import {
  createEnsureOwnBuilderHandler,
  type EnsureOwnBuilderDependencies,
} from "./ensureOwn";

const SUBJECT = {
  uid: "u1",
  email: "ada@example.com",
  emailVerified: true,
  isAdmin: false,
};

function setup(over: Partial<EnsureOwnBuilderDependencies> = {}) {
  const made: string[] = [];
  const POST = createEnsureOwnBuilderHandler({
    verify: async () => SUBJECT,
    limit: async () => null,
    hasBuilder: async () => false,
    make: async (subject) => {
      made.push(subject.uid);
      return true;
    },
    ...over,
  });
  const post = () =>
    POST(new Request("http://localhost/api/builder/me", { method: "POST" }));
  return { post, made };
}

describe("POST /api/builder/me", () => {
  it("refuses a request with no signed-in account", async () => {
    const { post, made } = setup({ verify: async () => null });
    expect((await post()).status).toBe(401);
    expect(made).toEqual([]);
  });

  it("makes the minimal Builder for a signed-in account that has none", async () => {
    const { post, made } = setup();
    const response = await post();
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ created: true });
    expect(made).toEqual(["u1"]);
  });

  it("leaves an existing Builder alone", async () => {
    const { post, made } = setup({ hasBuilder: async () => true });
    const response = await post();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ created: false });
    expect(made).toEqual([]);
  });

  it("says so when the Builder could not be made", async () => {
    const { post } = setup({ make: async () => false });
    expect((await post()).status).toBe(500);
  });

  it("answers the rate limit before writing", async () => {
    const { post, made } = setup({
      limit: async () => new Response(null, { status: 429 }),
    });
    expect((await post()).status).toBe(429);
    expect(made).toEqual([]);
  });
});
