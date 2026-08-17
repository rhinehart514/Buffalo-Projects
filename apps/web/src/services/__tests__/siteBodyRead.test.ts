import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const { mockFetch, mockLookup } = vi.hoisted(() => ({
  mockFetch: vi.fn(),
  mockLookup: vi.fn(),
}));

vi.mock("node:dns/promises", () => ({
  default: { lookup: mockLookup },
  lookup: mockLookup,
}));
const originalFetch = global.fetch;

import {
  extractBodyTextFromHtml,
  readSiteBody,
  siteBodyToArtifact,
} from "../artifactParserService";

describe("extractBodyTextFromHtml", () => {
  it("strips nav/script/style chrome and keeps readable main text", () => {
    const html = `<!doctype html><html><head>
      <title>Acme Robotics</title>
      <meta property="og:description" content="We build warehouse robots." />
      <style>.x{color:red}</style>
    </head><body>
      <nav>Home About Contact</nav>
      <script>console.log('tracking')</script>
      <main><h1>Acme Robotics</h1><p>We design autonomous warehouse robots used by 40 facilities.</p></main>
      <footer>Copyright 2026</footer>
    </body></html>`;

    const { title, description, bodyText } = extractBodyTextFromHtml(
      html,
      "https://acme.example.com",
    );
    expect(title).toBe("Acme Robotics");
    expect(description).toBe("We build warehouse robots.");
    expect(bodyText).toContain("autonomous warehouse robots");
    expect(bodyText).not.toContain("tracking");
    expect(bodyText).not.toContain("Home About Contact");
    expect(bodyText).not.toContain("Copyright");
  });
});

describe("readSiteBody", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockReset();
    mockLookup.mockReset();
    mockLookup.mockResolvedValue([{ address: "93.184.216.34", family: 4 }]);
    global.fetch = mockFetch;
  });
  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("degrades honestly for LinkedIn without fetching", async () => {
    const read = await readSiteBody("https://www.linkedin.com/in/jane");
    expect(read.linkedinFallback).toBe(true);
    expect(read.enriched).toBe(false);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("reads body text for a normal site", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      text: async () =>
        `<html><head><title>Jane</title></head><body><main><p>I build civic tools in Buffalo.</p></main></body></html>`,
    });
    const read = await readSiteBody("https://jane.example.com");
    expect(read.enriched).toBe(true);
    expect(read.bodyText).toContain("civic tools");
    expect(read.linkedinFallback).toBe(false);
  });

  it("returns un-enriched (not throwing) on a failed fetch", async () => {
    mockFetch.mockResolvedValueOnce({ ok: false, text: async () => "" });
    const read = await readSiteBody("https://down.example.com");
    expect(read.enriched).toBe(false);
    expect(read.linkedinFallback).toBe(false);
  });

  it("does not fetch a private destination", async () => {
    const read = await readSiteBody("http://127.0.0.1:8080/admin");

    expect(read.enriched).toBe(false);
    expect(read.linkedinFallback).toBe(false);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("caps the response body before extracting site text", async () => {
    const oversizedHtml = `${"x".repeat(1_000_001)}<title>Should not be used</title>`;
    mockFetch.mockResolvedValueOnce({
      ok: true,
      text: async () => oversizedHtml,
    });

    const read = await readSiteBody("https://jane.example.com");

    expect(read.enriched).toBe(false);
    expect(read.title).toBe("");
    expect(read.bodyText).toBe("");
  });
});

describe("siteBodyToArtifact", () => {
  it("turns an enriched read into a ParsedArtifact feeding the same pipeline", () => {
    const artifact = siteBodyToArtifact({
      url: "https://acme.example.com",
      title: "Acme Robotics",
      description: "We build warehouse robots.",
      bodyText: "long body...",
      linkedinFallback: false,
      enriched: true,
    });
    expect(artifact).not.toBeNull();
    expect(artifact!.type).toBe("url");
    expect(artifact!.title).toBe("Acme Robotics");
    expect(artifact!.sourceUrl).toBe("https://acme.example.com");
  });

  it("returns null for an un-enriched read", () => {
    const artifact = siteBodyToArtifact({
      url: "https://x.com",
      title: "",
      description: "",
      bodyText: "",
      linkedinFallback: true,
      enriched: false,
    });
    expect(artifact).toBeNull();
  });
});
