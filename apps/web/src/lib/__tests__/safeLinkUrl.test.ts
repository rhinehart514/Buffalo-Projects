import { describe, expect, it } from "vitest";

import { isSafeLinkUrl, stripUnsafeHastUrls } from "../safeLinkUrl";

describe("isSafeLinkUrl", () => {
  it("allows http, https, mailto, and relative URLs", () => {
    for (const url of [
      "https://example.com",
      "HTTP://example.com",
      "mailto:a@example.com",
      "/jobs/1",
      "#apply",
      "?q=1",
      "jobs/1",
    ]) {
      expect(isSafeLinkUrl(url)).toBe(true);
    }
  });

  it("rejects other schemes regardless of case, whitespace, or controls", () => {
    for (const url of [
      "javascript:alert(1)",
      "JaVaScRiPt:alert(1)",
      "  javascript:alert(1)",
      "\u0001javascript:alert(1)",
      "java\tscript:alert(1)",
      "java\nscript:alert(1)",
      "data:text/html,<script>1</script>",
      "vbscript:msgbox",
      "file:///etc/passwd",
    ]) {
      expect(isSafeLinkUrl(url)).toBe(false);
    }
  });
});

describe("stripUnsafeHastUrls", () => {
  it("removes unsafe href/src properties anywhere in the tree", () => {
    const tree = {
      type: "root",
      children: [
        {
          type: "element",
          tagName: "p",
          properties: {},
          children: [
            {
              type: "element",
              tagName: "a",
              properties: { href: "JavaScript:alert(1)" },
            },
            {
              type: "element",
              tagName: "img",
              properties: { src: "data:image/svg+xml,x", alt: "x" },
            },
            {
              type: "element",
              tagName: "a",
              properties: { href: "https://ok.example" },
            },
          ],
        },
      ],
    };
    stripUnsafeHastUrls(tree);
    const [p] = tree.children;
    expect(p?.children[0]?.properties).toEqual({});
    expect(p?.children[1]?.properties).toEqual({ alt: "x" });
    expect(p?.children[2]?.properties).toEqual({ href: "https://ok.example" });
  });
});
