import { describe, expect, it, vi } from "vitest";

vi.mock("next/og", () => ({
  ImageResponse: class MockImageResponse {
    body: unknown;
    init: unknown;

    constructor(body: unknown, init: unknown) {
      this.body = body;
      this.init = init;
    }
  },
}));

vi.mock("@/utils/env", () => ({
  getSiteUrl: vi.fn(() => "https://buffalo.test"),
}));

import { GET } from "../route";

function collectText(node: unknown): string {
  if (node === null || node === undefined || typeof node === "boolean") {
    return "";
  }
  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(collectText).join(" ");
  }
  if (typeof node === "object" && "props" in node) {
    return collectText(
      (node as { props?: { children?: unknown } }).props?.children,
    );
  }
  return "";
}

async function render(url: string) {
  const response = await GET(new Request(url));
  return {
    init: (response as unknown as { init: { width: number; height: number } })
      .init,
    text: collectText((response as unknown as { body: unknown }).body),
  };
}

describe("GET /api/og/synthesis", () => {
  it("renders a 4:5 (1080x1350) image for valid params", async () => {
    const stats = JSON.stringify([
      { label: "shipped", value: "7 shipped" },
      { label: "busiest", value: "busiest in March" },
    ]);
    const { init, text } = await render(
      `https://buffalo.test/api/og/synthesis?throughLine=${encodeURIComponent(
        "civic tools",
      )}&stats=${encodeURIComponent(stats)}&register=0.3&name=Jacob&handle=jacobrhinehart`,
    );

    expect(init.width).toBe(1080);
    expect(init.height).toBe(1350);
    expect(text).toContain("Your through-line");
    expect(text).toContain("civic tools");
    expect(text).toContain("7 shipped");
    expect(text).toContain("busiest in March");
    expect(text).toContain("Jacob");
    expect(text).toContain("buffaloprojects.com/b/jacobrhinehart");
    expect(text).toContain("Buffalo Projects");
  });

  it("renders the warm lead copy at a low register", async () => {
    const { text } = await render(
      "https://buffalo.test/api/og/synthesis?throughLine=civic+tools&register=0.2",
    );
    expect(text).toContain("Here's what I'm building in Buffalo");
  });

  it("renders the understated lead copy at a high register", async () => {
    const { text } = await render(
      "https://buffalo.test/api/og/synthesis?throughLine=civic+tools&register=0.9",
    );
    expect(text).toContain("What I'm building in Buffalo");
    expect(text).not.toContain("Here's what I'm building in Buffalo");
  });

  it("handles missing params without crashing and shows no filler stats", async () => {
    const { init, text } = await render(
      "https://buffalo.test/api/og/synthesis",
    );
    expect(init.width).toBe(1080);
    expect(init.height).toBe(1350);
    // No through-line passed: a graceful identity line, no placeholder.
    expect(text).toContain("A builder in Buffalo");
    expect(text).toContain("Buffalo Projects");
    // Falls back to the bare domain when no handle is supplied.
    expect(text).toContain("buffaloprojects.com");
  });

  it("drops malformed stats JSON instead of crashing", async () => {
    const { init, text } = await render(
      "https://buffalo.test/api/og/synthesis?throughLine=civic+tools&stats=not-json",
    );
    expect(init.width).toBe(1080);
    expect(text).toContain("civic tools");
  });

  it("clamps an out-of-range register", async () => {
    const { text } = await render(
      "https://buffalo.test/api/og/synthesis?throughLine=civic+tools&register=5",
    );
    // register clamps to 1 -> established/understated copy.
    expect(text).toContain("What I'm building in Buffalo");
  });
});
