import { describe, expect, it } from "vitest";

import { configForDisplay } from "./authCommands";

describe("CLI configuration output", () => {
  it("removes the fallback token from display configuration", () => {
    expect(
      configForDisplay({ editor: "code", token: "bp_secret-token" }),
    ).toEqual({ editor: "code" });
  });
});
