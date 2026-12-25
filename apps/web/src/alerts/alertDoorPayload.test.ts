import { describe, expect, it } from "vitest";

import { alertDoorPayloadSchema } from "./alertDoorPayload";

describe("alertDoorPayloadSchema", () => {
  const base = { layers: ["job"] };
  it("accepts plain words and defaults to weekly", () => {
    expect(
      alertDoorPayloadSchema.parse({ ...base, query: "welding jobs" })
        .frequency,
    ).toBe("weekly");
  });
  it.each([
    "jobs at https://spam.example",
    "visit www.spam.example",
    "mail me@spam.example",
    "line\nbreak",
  ])("rejects link-like or multi-line words: %s", (query) => {
    expect(alertDoorPayloadSchema.safeParse({ ...base, query }).success).toBe(
      false,
    );
  });
});
