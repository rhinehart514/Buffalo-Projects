import { describe, expect, it } from "vitest";

import { labelBadge } from "../badgeSvg";
import { agentPageUrl } from "../publicPages";
import { clipText, shareCardPhoto } from "../shareCard";

import { FOUNDATIONS } from "@/tokens/foundations";

describe("agentPageUrl", () => {
  it("marks a page link an agent hands out, keeping any query", () => {
    expect(agentPageUrl("/events/abc")).toBe(
      "https://buffaloprojects.com/events/abc?via=mcp",
    );
    expect(agentPageUrl("/check?address=a.com")).toBe(
      "https://buffaloprojects.com/check?address=a.com&via=mcp",
    );
  });
});

describe("share card helpers", () => {
  it("clips long text on a word-safe ellipsis", () => {
    expect(clipText("a  b", 10)).toBe("a b");
    expect(clipText("abcdefghij", 5)).toBe("abcd…");
  });

  it("drops a photo that isn't a png or jpeg, or can't be read", async () => {
    const svg = async () =>
      new Response("<svg/>", { headers: { "content-type": "image/svg+xml" } });
    expect(await shareCardPhoto("https://x.test/a.svg", svg)).toBeNull();
    const failing = async () => {
      throw new Error("offline");
    };
    expect(await shareCardPhoto("https://x.test/a.png", failing)).toBeNull();
    const png = async () =>
      new Response(new Uint8Array([1, 2, 3]), {
        headers: { "content-type": "image/png" },
      });
    expect(await shareCardPhoto("https://x.test/a.png", png)).toBe(
      "data:image/png;base64,AQID",
    );
  });
});

describe("labelBadge", () => {
  it("escapes the text it draws", () => {
    const svg = labelBadge({
      label: "Buffalo Projects",
      value: "Live <b>",
      color: FOUNDATIONS.ink,
      title: "Live <b>",
    });
    expect(svg).toContain("Live &lt;b&gt;");
    expect(svg).not.toContain("<b>");
  });
});
