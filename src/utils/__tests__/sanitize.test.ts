import { describe, expect, it } from "vitest";

import {
  escapeHTML,
  sanitizeHTMLContent,
  sanitizeInput,
  sanitizeSearchQuery,
  sanitizeURL,
  sanitizeURLInput,
} from "@/utils/sanitize";

describe("sanitizeInput", () => {
  it("strips all HTML tags", () => {
    expect(sanitizeInput("<b>bold</b>")).toBe("bold");
  });

  it("strips script tags", () => {
    expect(sanitizeInput('<script>alert("xss")</script>')).toBe("");
  });

  it("returns empty string for empty input", () => {
    expect(sanitizeInput("")).toBe("");
  });

  it("trims whitespace", () => {
    expect(sanitizeInput("  hello  ")).toBe("hello");
  });

  it("handles plain text without modification", () => {
    expect(sanitizeInput("plain text")).toBe("plain text");
  });

  it("strips nested HTML", () => {
    expect(sanitizeInput("<div><p>text</p></div>")).toBe("text");
  });
});

describe("sanitizeHTMLContent", () => {
  it("allows default safe tags", () => {
    expect(sanitizeHTMLContent("<p>hello</p>")).toBe("<p>hello</p>");
    expect(sanitizeHTMLContent("<strong>bold</strong>")).toBe(
      "<strong>bold</strong>",
    );
    expect(sanitizeHTMLContent("<em>italic</em>")).toBe("<em>italic</em>");
  });

  it("strips script tags", () => {
    expect(sanitizeHTMLContent('<script>alert("xss")</script>')).toBe("");
  });

  it("allows href attribute on anchors", () => {
    const result = sanitizeHTMLContent(
      '<a href="https://example.com">link</a>',
    );
    expect(result).toContain("href");
    expect(result).toContain("example.com");
  });

  it("strips disallowed attributes", () => {
    const result = sanitizeHTMLContent('<p onclick="alert()">text</p>');
    expect(result).not.toContain("onclick");
    expect(result).toContain("text");
  });

  it("returns empty string for empty input", () => {
    expect(sanitizeHTMLContent("")).toBe("");
  });

  it("respects custom allowed tags", () => {
    const result = sanitizeHTMLContent("<div>hello</div>", {
      allowedTags: ["div"],
    });
    expect(result).toBe("<div>hello</div>");
  });

  it("strips tags not in custom allowedTags", () => {
    const result = sanitizeHTMLContent("<p>hello</p>", {
      allowedTags: ["div"],
    });
    expect(result).toBe("hello");
  });

  it("allows blockquote by default", () => {
    expect(sanitizeHTMLContent("<blockquote>quote</blockquote>")).toBe(
      "<blockquote>quote</blockquote>",
    );
  });

  it("allows list elements by default", () => {
    const result = sanitizeHTMLContent("<ul><li>item</li></ul>");
    expect(result).toContain("<ul>");
    expect(result).toContain("<li>");
  });
});

describe("sanitizeURLInput", () => {
  it("returns valid https URL", () => {
    expect(sanitizeURLInput("https://example.com")).toBe(
      "https://example.com/",
    );
  });

  it("returns valid http URL", () => {
    expect(sanitizeURLInput("http://example.com")).toBe("http://example.com/");
  });

  it("rejects javascript: protocol", () => {
    expect(sanitizeURLInput("javascript:alert(1)")).toBe("");
  });

  it("rejects data: protocol", () => {
    expect(sanitizeURLInput("data:text/html,<h1>test</h1>")).toBe("");
  });

  it("rejects vbscript: protocol", () => {
    expect(sanitizeURLInput("vbscript:msgbox")).toBe("");
  });

  it("returns empty string for invalid URL", () => {
    expect(sanitizeURLInput("not a url")).toBe("");
  });

  it("returns empty string for empty input", () => {
    expect(sanitizeURLInput("")).toBe("");
  });

  it("preserves query params and fragments", () => {
    const url = "https://example.com/path?q=1#section";
    expect(sanitizeURLInput(url)).toBe(url);
  });

  it("rejects ftp protocol", () => {
    expect(sanitizeURLInput("ftp://files.example.com")).toBe("");
  });
});

describe("sanitizeURL", () => {
  it("is an alias for sanitizeURLInput", () => {
    expect(sanitizeURL("https://example.com")).toBe(
      sanitizeURLInput("https://example.com"),
    );
    expect(sanitizeURL("javascript:alert(1)")).toBe("");
  });
});

describe("escapeHTML", () => {
  it("escapes ampersand", () => {
    expect(escapeHTML("a & b")).toBe("a &amp; b");
  });

  it("escapes angle brackets", () => {
    expect(escapeHTML("<div>")).toBe("&lt;div&gt;");
  });

  it("escapes double quotes", () => {
    expect(escapeHTML('"hello"')).toBe("&quot;hello&quot;");
  });

  it("escapes single quotes", () => {
    expect(escapeHTML("it's")).toBe("it&#39;s");
  });

  it("handles string with all special characters", () => {
    expect(escapeHTML(`<a href="x">&'`)).toBe(
      "&lt;a href=&quot;x&quot;&gt;&amp;&#39;",
    );
  });

  it("returns plain text unchanged", () => {
    expect(escapeHTML("hello world")).toBe("hello world");
  });
});

describe("sanitizeSearchQuery", () => {
  it("removes special characters", () => {
    expect(sanitizeSearchQuery("hello!@#world")).toBe("helloworld");
  });

  it("preserves hyphens", () => {
    expect(sanitizeSearchQuery("hello-world")).toBe("hello-world");
  });

  it("preserves spaces", () => {
    expect(sanitizeSearchQuery("hello world")).toBe("hello world");
  });

  it("trims whitespace", () => {
    expect(sanitizeSearchQuery("  hello  ")).toBe("hello");
  });

  it("truncates to 100 characters", () => {
    const longQuery = "a".repeat(150);
    expect(sanitizeSearchQuery(longQuery)).toHaveLength(100);
  });

  it("handles empty string", () => {
    expect(sanitizeSearchQuery("")).toBe("");
  });

  it("removes brackets and parentheses", () => {
    expect(sanitizeSearchQuery("test(1)[2]{3}")).toBe("test123");
  });
});
