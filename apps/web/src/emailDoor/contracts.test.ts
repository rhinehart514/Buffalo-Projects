import { describe, expect, it } from "vitest";

import {
  completeDoorInputSchema,
  doorPathSchema,
  requestDoorInputSchema,
} from "./contracts";

describe("requestDoorInputSchema", () => {
  it("lowercases the address and defaults to a plain sign-in that lands on /app", () => {
    const parsed = requestDoorInputSchema.parse({
      email: "  Jamie@Example.COM ",
    });
    expect(parsed.email).toBe("jamie@example.com");
    expect(parsed.intent).toEqual({ kind: "account", payload: null });
    expect(parsed.returnTo).toBe("/app");
  });

  it.each([
    "https://evil.example",
    "//evil.example",
    "/\\evil.com",
    "/%5Cevil.com",
    "/%2F%2Fevil.com",
    "app",
  ])("refuses a return link that leaves the site: %s", (returnTo) => {
    expect(doorPathSchema.safeParse(returnTo).success).toBe(false);
  });

  it("keeps an ordinary path with its query", () => {
    expect(doorPathSchema.parse("/jobs/1?from=alert")).toBe(
      "/jobs/1?from=alert",
    );
  });

  it("refuses a filled honeypot and a bad address", () => {
    expect(
      requestDoorInputSchema.safeParse({ email: "a@b.co", website: "x" })
        .success,
    ).toBe(false);
    expect(requestDoorInputSchema.safeParse({ email: "nope" }).success).toBe(
      false,
    );
  });
});

describe("completeDoorInputSchema", () => {
  it("accepts only an id shaped like ours", () => {
    expect(
      completeDoorInputSchema.safeParse({ door: "WlkjAbcAsZpKVkApiYQu8IzL" })
        .success,
    ).toBe(true);
    expect(completeDoorInputSchema.safeParse({ door: "../../x" }).success).toBe(
      false,
    );
  });
});
