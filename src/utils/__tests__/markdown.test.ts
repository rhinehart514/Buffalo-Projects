import { describe, expect, it } from "vitest";

import { markdownToHtml } from "@/utils/markdown";

describe("markdownToHtml", () => {
  describe("empty / whitespace input", () => {
    it("returns empty string for empty input", () => {
      expect(markdownToHtml("")).toBe("");
    });

    it("returns empty string for whitespace-only input", () => {
      expect(markdownToHtml("   ")).toBe("");
    });
  });

  describe("paragraphs", () => {
    it("wraps plain text in <p>", () => {
      expect(markdownToHtml("hello world")).toBe("<p>hello world</p>");
    });

    it("separates paragraphs on blank lines", () => {
      const result = markdownToHtml("first\n\nsecond");
      expect(result).toContain("<p>first</p>");
      expect(result).toContain("<p>second</p>");
    });

    it("joins consecutive lines with <br>", () => {
      const result = markdownToHtml("line one\nline two");
      // DOMPurify normalizes <br /> to <br>
      expect(result).toContain("line one<br");
      expect(result).toContain("line two");
    });
  });

  describe("inline formatting", () => {
    it("converts **bold** to <strong>", () => {
      const result = markdownToHtml("**bold text**");
      expect(result).toContain("<strong>bold text</strong>");
    });

    it("converts *italic* to <em>", () => {
      const result = markdownToHtml("*italic text*");
      expect(result).toContain("<em>italic text</em>");
    });

    it("converts _underscore_ to <em>", () => {
      const result = markdownToHtml("_underscored_");
      expect(result).toContain("<em>underscored</em>");
    });

    it("converts ~~strikethrough~~ to <del>", () => {
      const result = markdownToHtml("~~deleted~~");
      expect(result).toContain("<del>deleted</del>");
    });

    it("converts `code` to <code>", () => {
      const result = markdownToHtml("`code`");
      expect(result).toContain("<code>code</code>");
    });
  });

  describe("links", () => {
    it("converts [text](url) to anchor tag", () => {
      const result = markdownToHtml("[click](https://example.com)");
      expect(result).toContain('href="https://example.com/"');
      expect(result).toContain("click</a>");
      expect(result).toContain('target="_blank"');
      expect(result).toContain('rel="noopener noreferrer"');
    });

    it("strips unsafe URLs in links", () => {
      const result = markdownToHtml("[bad](javascript:alert(1))");
      expect(result).not.toContain("javascript:");
      expect(result).not.toContain("<a");
    });
  });

  describe("lists", () => {
    it("converts - items to <ul><li>", () => {
      const result = markdownToHtml("- item one\n- item two");
      expect(result).toContain("<ul>");
      expect(result).toContain("<li>item one</li>");
      expect(result).toContain("<li>item two</li>");
      expect(result).toContain("</ul>");
    });

    it("converts * items to <ul><li>", () => {
      const result = markdownToHtml("* item one\n* item two");
      expect(result).toContain("<li>item one</li>");
    });

    it("converts + items to <ul><li>", () => {
      const result = markdownToHtml("+ item one");
      expect(result).toContain("<li>item one</li>");
    });

    it("applies inline formatting inside list items", () => {
      const result = markdownToHtml("- **bold item**");
      expect(result).toContain("<strong>bold item</strong>");
    });
  });

  describe("mixed content", () => {
    it("handles paragraph followed by list", () => {
      const md = "intro text\n\n- item one\n- item two";
      const result = markdownToHtml(md);
      expect(result).toContain("<p>intro text</p>");
      expect(result).toContain("<ul>");
    });

    it("handles list followed by paragraph", () => {
      const md = "- item one\n\nconclusion";
      const result = markdownToHtml(md);
      expect(result).toContain("<ul>");
      expect(result).toContain("<p>conclusion</p>");
    });
  });

  describe("HTML escaping", () => {
    it("escapes raw HTML in text", () => {
      const result = markdownToHtml("<script>alert('xss')</script>");
      expect(result).not.toContain("<script>");
    });

    it("escapes angle brackets in plain text", () => {
      const result = markdownToHtml("a < b > c");
      expect(result).toContain("&lt;");
      expect(result).toContain("&gt;");
    });
  });

  describe("carriage returns", () => {
    it("normalizes \\r\\n to \\n", () => {
      const result = markdownToHtml("line one\r\nline two");
      expect(result).toContain("line one<br");
      expect(result).toContain("line two");
    });
  });
});
