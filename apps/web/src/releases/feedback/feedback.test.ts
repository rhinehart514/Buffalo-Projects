import { describe, expect, it } from "vitest";

import { repliedIn, SEND_LABEL } from "./feedback";

describe("feedback words", () => {
  it("names the send button after the chosen tile", () => {
    expect(SEND_LABEL.idea).toBe("Send idea");
    expect(SEND_LABEL.broken).toBe("Send report");
  });

  it("says how long the reply took", () => {
    expect(
      repliedIn({
        id: "n",
        kind: "idea",
        text: "t",
        sentAt: "2026-12-15T10:00:00Z",
        reply: { text: "Yes", by: "Jacob", at: "2026-12-16T05:00:00Z" },
      }),
    ).toBe("replied in 19 hours");
  });
});
