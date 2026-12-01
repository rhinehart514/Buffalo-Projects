import { describe, expect, it } from "vitest";

import { builderDocumentSchema } from "./builderContract";

describe("builderDocumentSchema track", () => {
  it.each(["explorer", "creator"])(
    "reads the retired %s track as builder",
    (track) => {
      const parsed = builderDocumentSchema.safeParse({ name: "Noah", track });
      expect(parsed.success && parsed.data.track).toBe("builder");
    },
  );

  it("still rejects a track it has never stored", () => {
    expect(
      builderDocumentSchema.safeParse({ name: "Noah", track: "wizard" })
        .success,
    ).toBe(false);
  });
});
