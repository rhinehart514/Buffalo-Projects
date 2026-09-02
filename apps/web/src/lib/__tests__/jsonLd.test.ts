import { describe, expect, it } from "vitest";

import { serializeJsonLd } from "../jsonLd";

describe("serializeJsonLd", () => {
  it("keeps owner-controlled text inside the JSON-LD script", () => {
    const serialized = serializeJsonLd({
      name: '</script><script>alert("owned")</script>',
      description: "Rock & Roll\u2028Buffalo\u2029Projects",
    });

    expect(serialized).toBe(
      '{"name":"\\u003c/script\\u003e\\u003cscript\\u003ealert(\\"owned\\")\\u003c/script\\u003e","description":"Rock \\u0026 Roll\\u2028Buffalo\\u2029Projects"}',
    );
    expect(serialized).not.toContain("<");
    expect(serialized).not.toContain(">");
    expect(serialized).not.toContain("&");
    expect(JSON.parse(serialized)).toEqual({
      name: '</script><script>alert("owned")</script>',
      description: "Rock & Roll\u2028Buffalo\u2029Projects",
    });
  });

  it("matches JSON.stringify for ordinary structured data", () => {
    expect(
      serializeJsonLd({
        "@context": "https://schema.org",
        count: 2,
        available: true,
      }),
    ).toBe('{"@context":"https://schema.org","count":2,"available":true}');
  });
});
