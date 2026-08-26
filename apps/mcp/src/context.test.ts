import { afterEach, describe, expect, it } from "vitest";

import {
  contextBaseUrl,
  contextToken,
  resolveBaseUrl,
  resolveToken,
  withHostedRequestContext,
} from "./context";

const originalToken = process.env["BUFFALO_TOKEN"];
const originalBaseUrl = process.env["BUFFALO_BASE_URL"];

afterEach(() => {
  if (originalToken === undefined) {
    delete process.env["BUFFALO_TOKEN"];
  } else {
    process.env["BUFFALO_TOKEN"] = originalToken;
  }
  if (originalBaseUrl === undefined) {
    delete process.env["BUFFALO_BASE_URL"];
  } else {
    process.env["BUFFALO_BASE_URL"] = originalBaseUrl;
  }
});

describe("hosted request context", () => {
  it("resolves explicit values before request context and environment", () => {
    process.env["BUFFALO_TOKEN"] = "env-token";
    process.env["BUFFALO_BASE_URL"] = "https://env.example";

    withHostedRequestContext(
      { token: "session-token", baseUrl: "https://session.example" },
      () => {
        expect(resolveToken()).toBe("session-token");
        expect(resolveBaseUrl()).toBe("https://session.example");
        expect(resolveToken("input-token")).toBe("input-token");
        expect(resolveBaseUrl("https://input.example")).toBe(
          "https://input.example",
        );
        expect(contextToken()).toBe("session-token");
        expect(contextBaseUrl()).toBe("https://session.example");
      },
    );
  });

  it("does not leak request context outside the callback", () => {
    expect(contextToken()).toBeUndefined();
    expect(contextBaseUrl()).toBeUndefined();
  });
});
