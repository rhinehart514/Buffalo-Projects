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
