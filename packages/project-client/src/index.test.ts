import { describe, expect, it } from "vitest";

import { createHttpProjectReadRepository } from "./index";

describe("HTTP project read repository", () => {
  it("aborts a hosted request after the configured deadline", async () => {
    const repository = createHttpProjectReadRepository({
      baseUrl: "https://buffalo.test",
      timeoutMs: 5,
      fetchImpl: (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(init.signal?.reason);
          });
        }),
    });

    await expect(repository.list()).rejects.toMatchObject({
      name: "TimeoutError",
    });
  });
});

describe("authenticated transport", () => {
  it("pins the bearer to the configured origin and refuses redirects", async () => {
    const { createAuthenticatedFetch } = await import("./index");
    let calls = 0;
    const request = createAuthenticatedFetch({
      baseUrl: "https://buffalo.test",
      token: "bp_test",
      fetchImpl: async (input, init) => {
        calls += 1;
        expect(String(input)).toBe("https://buffalo.test/api/builder/projects");
        expect(new Headers(init?.headers).get("authorization")).toBe(
          "Bearer bp_test",
        );
        expect(init?.redirect).toBe("error");
        return new Response("{}");
      },
    });
    expect(() => request("https://outside.test/path")).toThrow("escaped");
    expect(calls).toBe(0);
    await request("/api/builder/projects");
    expect(calls).toBe(1);
  });
});
