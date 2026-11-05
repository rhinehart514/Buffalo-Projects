import { describe, it, expect } from "vitest";

import type { WorkEntrySource } from "@buffalo/schema";
import { applyWriteTrust, trustForSource } from "@/lib/writeTrust";

describe("writeTrust — source → trust policy", () => {
  describe("trustForSource", () => {
    it.each([
      ["github_commit"],
      ["github_release"],
      ["agent"],
      ["cli"],
      ["mcp"],
      ["manual"],
    ] as Array<[WorkEntrySource]>)(
      "%s is a high-trust auto-keep source",
      (source) => {
        expect(trustForSource(source)).toBe("keep");
      },
    );

    it("fails closed to 'draft' for an unknown / future noisy source", () => {
      // Future nets (calendar/rss/webhook) are not yet in the enum; until a
      // later agent adds them + a row here, they must default to draft.
      expect(trustForSource("calendar" as WorkEntrySource)).toBe("draft");
      expect(trustForSource("webhook" as WorkEntrySource)).toBe("draft");
    });
  });

  describe("applyWriteTrust", () => {
    it("a keep source honours the requested visibility", () => {
      expect(applyWriteTrust("agent", "public")).toEqual({
        visibility: "public",
        agentDrafted: false,
        trust: "keep",
      });
      expect(applyWriteTrust("github_commit", "private")).toEqual({
        visibility: "private",
        agentDrafted: false,
        trust: "keep",
      });
    });

    it("a keep source defaults to private when no visibility requested", () => {
      expect(applyWriteTrust("cli", undefined).visibility).toBe("private");
    });

    it("a keep source preserves an explicit agentDrafted request", () => {
      expect(applyWriteTrust("agent", "public", true).agentDrafted).toBe(true);
    });

    it("a draft (unknown/noisy) source is forced private + flagged, ignoring request", () => {
      expect(applyWriteTrust("calendar" as WorkEntrySource, "public")).toEqual({
        visibility: "private",
        agentDrafted: true,
        trust: "draft",
      });
    });
  });
});
