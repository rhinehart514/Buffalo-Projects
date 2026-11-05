import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// ── Hoisted mocks ────────────────────────────────────────────────────
const { mockFetch, mockLookup } = vi.hoisted(() => ({
  mockFetch: vi.fn(),
  mockLookup: vi.fn(),
}));

vi.mock("node:dns/promises", () => ({
  default: { lookup: mockLookup },
  lookup: mockLookup,
}));

vi.mock("@/lib/http/pinnedHttpFetch", () => ({
  fetchPinnedHttp: mockFetch,
}));

// Save original fetch
const originalFetch = global.fetch;

// ── Import under test ────────────────────────────────────────────────
import { fetchPublic } from "@/lib/http/publicFetch";

import { parseArtifact } from "../artifacts/parser";

// ── Tests ────────────────────────────────────────────────────────────
describe("artifactParserService", () => {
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

  describe("parseArtifact - text input", () => {
    it("parses plain text without URL", async () => {
      const result = await parseArtifact("This is a plain text description");

      expect(result.type).toBe("text");
      expect(result.title).toBe("This is a plain text description");
      expect(result.description).toBe("");
    });

    it("splits text at first sentence boundary", async () => {
      const result = await parseArtifact(
        "First sentence. Second sentence with more details.",
      );

      expect(result.type).toBe("text");
      expect(result.title).toBe("First sentence.");
      expect(result.description).toBe("Second sentence with more details.");
    });

    it("truncates long titles to 120 characters", async () => {
      const longText = "A".repeat(200);
      const result = await parseArtifact(longText);

      expect(result.title.length).toBe(120);
    });

    it("derives a short title from a long builder-verb sentence", async () => {
      const result = await parseArtifact(
        "Built a campus study-room finder web app for UB — scrapes room schedules and shows open rooms live, 300 weekly users",
      );

      expect(result.type).toBe("text");
      expect(result.title).toBe("Campus study-room finder web app for UB");
      // The full paste survives as the description.
      expect(result.description).toContain("scrapes room schedules");
      expect(result.description).toContain("Built a campus study-room");
    });

    it("derives a short title from a long single-sentence paste with trailing period", async () => {
      const result = await parseArtifact(
        "Built a Discord bot that schedules pickup soccer games for UB students — 120 signups in the first month, deployed on Railway.",
      );

      expect(result.title).toBe(
        "Discord bot that schedules pickup soccer games for UB",
      );
      expect(result.description).toContain("120 signups");
    });

    it("keeps short builder-verb sentences verbatim as the title", async () => {
      const result = await parseArtifact("Built a small CLI for notes");

      expect(result.title).toBe("Built a small CLI for notes");
      expect(result.description).toBe("");
    });

    it("handles exclamation and question marks as sentence boundaries", async () => {
      const result = await parseArtifact(
        "What is this? More explanation here.",
      );

      expect(result.title).toBe("What is this?");
      expect(result.description).toBe("More explanation here.");
    });

    it("keeps an embedded live URL as source evidence without fetching", async () => {
      const result = await parseArtifact(
        "I built a volunteer scheduler at https://example.com/demo. It reduced coordinator text messages.",
      );

      expect(result.type).toBe("url");
      expect(result.sourceUrl).toBe("https://example.com/demo");
      expect(result.title).toBe("I built a volunteer scheduler.");
      expect(result.description).toBe("It reduced coordinator text messages.");
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it("keeps an embedded GitHub repo as source evidence and enriches metadata", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        text: async () =>
          JSON.stringify({
            name: "proof-workspace",
            description: "Reviewer-ready project pages",
            owner: { login: "buffalo" },
            stargazers_count: 12,
            forks_count: 2,
            language: "TypeScript",
            topics: ["work"],
            default_branch: "main",
            private: false,
            pushed_at: "2026-05-31T12:00:00Z",
          }),
      });

      const result = await parseArtifact(
        "I shipped the proof workspace: https://github.com/buffalo/proof-workspace, with reviewer-ready project pages.",
      );

      expect(result.type).toBe("github");
      expect(result.sourceUrl).toBe(
        "https://github.com/buffalo/proof-workspace",
      );
      // The long builder-verb sentence shortens to the thing itself; the
      // full paste survives as the description.
      expect(result.title).toBe("Proof workspace");
      expect(result.description).toContain("reviewer-ready project pages");
      expect(result.metadata?.repo).toBe("proof-workspace");
      expect(mockFetch).toHaveBeenCalledWith(
        "https://api.github.com/repos/buffalo/proof-workspace",
        expect.any(Object),
      );
    });

    it("does not URL-encode URL+prose pastes with em-dashes", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        text: async () =>
          JSON.stringify({
            name: "next.js",
            description: "The React Framework",
            owner: { login: "vercel" },
            stargazers_count: 0,
            forks_count: 0,
            language: "JavaScript",
            topics: [],
            default_branch: "canary",
            private: false,
            pushed_at: "2026-05-31T12:00:00Z",
          }),
      });

      // Regression: `new URL()` would silently accept the whole string and
      // percent-encode the whitespace and em-dash, producing a gibberish title
      // like "https://github.com/vercel/next.js%20%E2%80%94%20I%20shipped...".
      const result = await parseArtifact(
        "https://github.com/vercel/next.js — I shipped a portfolio site with 200 weekly visitors.",
      );

      expect(result.type).toBe("github");
      expect(result.sourceUrl).toBe("https://github.com/vercel/next.js");
      expect(result.title).not.toContain("%20");
      expect(result.title).not.toContain("%E2%80%94");
      expect(result.title).toBe(
        "I shipped a portfolio site with 200 weekly visitors.",
      );
      expect(result.metadata?.repo).toBe("next.js");
    });
  });

  describe("parseArtifact - URL detection", () => {
    it("rejects URLs without protocol", async () => {
      const result = await parseArtifact("example.com");

      expect(result.type).toBe("text");
    });

    it("accepts http:// URLs", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        text: async () => "<html><title>Test</title></html>",
      });

      const result = await parseArtifact("http://example.com");

      expect(result.type).toBe("url");
    });

    it("accepts https:// URLs", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        text: async () => "<html><title>Test</title></html>",
      });

      const result = await parseArtifact("https://example.com");

      expect(result.type).toBe("url");
    });

    it("does not fetch loopback, private, link-local, or metadata destinations", async () => {
      for (const input of [
        "http://127.0.0.1/admin",
        "https://10.0.0.8/internal",
        "https://172.16.0.8/internal",
        "https://192.168.1.8/internal",
        "https://169.254.169.254/latest/meta-data",
        "https://metadata.google.internal/computeMetadata/v1",
        "https://[::1]/admin",
        "https://[fd12:3456::1]/internal",
        "https://192.88.99.1/relay",
        "https://[64:ff9b::a9fe:a9fe]/nat64-metadata",
        "https://[64:ff9b:1::a00:8]/nat64-local",
        "https://[2002:a9fe:a9fe::1]/6to4",
        "https://[2001:0:4136:e378::1]/teredo",
        "https://[fec0::1]/site-local",
        "https://[100::1]/discard",
        "https://public.example:6379/redis",
        "https://public.example:8080/admin",
        "http://public.example:22/ssh",
      ]) {
        const result = await parseArtifact(input);

        expect(result.type, input).toBe("url");
        expect(result.enriched, input).toBe(false);
      }

      expect(mockFetch).not.toHaveBeenCalled();
    });

    it("fails closed when DNS answers with a NAT64 or 6to4 address", async () => {
      for (const address of ["64:ff9b::a00:8", "2002:a00:8::1"]) {
        mockLookup.mockResolvedValueOnce([{ address, family: 6 }]);
        const result = await parseArtifact("https://tunnel.example/page");
        expect(result.enriched, address).toBe(false);
      }
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it("still fetches public hosts on explicit standard ports", async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers(),
      });
      await expect(
        fetchPublic("https://public.example:443/page", {}),
      ).resolves.not.toBeNull();
      await expect(
        fetchPublic("http://public.example:80/page", {}),
      ).resolves.not.toBeNull();
    });

    it("fails closed when a public hostname resolves to a private address", async () => {
      mockLookup.mockResolvedValue([{ address: "10.0.0.8", family: 4 }]);

      const result = await parseArtifact("https://public.example/page");

      expect(result.title).toBe("page (public.example)");
      expect(result.enriched).toBe(false);
      expect(mockLookup).toHaveBeenCalledWith("public.example", {
        all: true,
        verbatim: true,
      });
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it("pins the validated address so a later DNS answer cannot rebind the connection", async () => {
      mockLookup
        .mockResolvedValueOnce([{ address: "93.184.216.34", family: 4 }])
        .mockResolvedValueOnce([{ address: "169.254.169.254", family: 4 }]);
      mockFetch.mockResolvedValueOnce({
        ok: true,
        text: async () => "<html><title>Pinned public page</title></html>",
      });

      const result = await parseArtifact("https://rebind.example/page");

      expect(result.title).toBe("Pinned public page");
      expect(mockLookup).toHaveBeenCalledTimes(1);
      expect(mockFetch).toHaveBeenCalledWith(
        "https://rebind.example/page",
        expect.objectContaining({
          resolvedAddress: { address: "93.184.216.34", family: 4 },
        }),
      );
    });

    it("validates each redirect destination before following it", async () => {
      mockFetch
        .mockResolvedValueOnce({
          ok: false,
          status: 302,
          headers: new Headers({ location: "https://example.com/final" }),
        })
        .mockResolvedValueOnce({
          ok: true,
          text: async () => "<html><title>Final page</title></html>",
        });

      const result = await parseArtifact("https://example.com/start");

      expect(result.title).toBe("Final page");
      expect(mockFetch).toHaveBeenNthCalledWith(
        1,
        "https://example.com/start",
        expect.objectContaining({
          resolvedAddress: { address: "93.184.216.34", family: 4 },
        }),
      );
      expect(mockFetch).toHaveBeenNthCalledWith(
        2,
        "https://example.com/final",
        expect.objectContaining({
          resolvedAddress: { address: "93.184.216.34", family: 4 },
        }),
      );
    });

    it("stops before a redirect into a private destination", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 302,
        headers: new Headers({
          location: "http://169.254.169.254/latest/meta-data",
        }),
      });

      const result = await parseArtifact("https://example.com/start");

      expect(result.title).toBe("start (example.com)");
      expect(result.enriched).toBe(false);
      expect(mockFetch).toHaveBeenCalledTimes(1);
      expect(mockFetch).toHaveBeenCalledWith(
        "https://example.com/start",
        expect.objectContaining({
          resolvedAddress: { address: "93.184.216.34", family: 4 },
        }),
      );
    });

    it("does not forward credentials across an origin-changing redirect", async () => {
      mockFetch
        .mockResolvedValueOnce({
          ok: false,
          status: 302,
          headers: new Headers({ location: "https://other.example/final" }),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
        });

      await fetchPublic("https://example.com/start", {
        headers: {
          Authorization: "Bearer private-token",
          Cookie: "session=private",
          "Proxy-Authorization": "Basic private-proxy-token",
        },
      });

      const firstHeaders = new Headers(mockFetch.mock.calls[0]?.[1]?.headers);
      const secondHeaders = new Headers(mockFetch.mock.calls[1]?.[1]?.headers);
      expect(firstHeaders.get("authorization")).toBe("Bearer private-token");
      expect(firstHeaders.get("cookie")).toBe("session=private");
      expect(firstHeaders.get("proxy-authorization")).toBe(
        "Basic private-proxy-token",
      );
      for (const name of ["authorization", "cookie", "proxy-authorization"]) {
        expect(secondHeaders.has(name)).toBe(false);
      }
    });

    it("does not parse an HTML response beyond the response-size cap", async () => {
      const oversizedHtml = `${"x".repeat(1_000_001)}<title>Should not be used</title>`;
      mockFetch.mockResolvedValueOnce({
        ok: true,
        text: async () => oversizedHtml,
      });

      const result = await parseArtifact("https://example.com/page");

      expect(result.title).toBe("page (example.com)");
      expect(result.enriched).toBe(false);
    });
  });

  describe("parseArtifact - type detection", () => {
    it("detects GitHub URLs", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        text: async () =>
          JSON.stringify({
            name: "test-repo",
            description: "A test repo",
            owner: { login: "testuser" },
            stargazers_count: 100,
            forks_count: 10,
            language: "TypeScript",
            topics: ["test"],
            default_branch: "main",
            private: false,
            pushed_at: "2024-01-01T00:00:00Z",
          }),
      });

      const result = await parseArtifact(
        "https://github.com/testuser/test-repo",
      );

      expect(result.type).toBe("github");
      expect(result.metadata).toBeDefined();
      expect(result.metadata?.owner).toBe("testuser");
      expect(result.metadata?.repo).toBe("test-repo");
      expect(result.metadata?.stars).toBe(100);
    });

    it("detects Notion URLs", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        text: async () =>
          '<html><meta property="og:title" content="My Notion Page"></html>',
      });

      const result = await parseArtifact("https://notion.so/my-page");

      expect(result.type).toBe("notion");
    });

    it("detects notion.site subdomains", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        text: async () => "<html><title>My Site</title></html>",
      });

      const result = await parseArtifact("https://mysite.notion.site/page");

      expect(result.type).toBe("notion");
    });

    it("deep-parses a Devpost project page with demo + repo evidence", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        text: async () =>
          `<html>
            <meta property="og:title" content="CampusCart">
            <meta property="og:description" content="Group grocery runs for dorms.">
            <nav class="app-links">
              <a href="https://campuscart.vercel.app">Try it out</a>
              <a href="https://devpost.com/help">Help</a>
            </nav>
            <div><a href="https://github.com/team/campuscart">GitHub Repo</a></div>
          </html>`,
      });

      const result = await parseArtifact(
        "https://devpost.com/software/campuscart",
      );

      expect(result.type).toBe("devpost");
      expect(result.title).toBe("CampusCart");
      expect(result.description).toBe("Group grocery runs for dorms.");
      expect(result.evidenceLinks).toEqual([
        "https://campuscart.vercel.app/",
        "https://github.com/team/campuscart",
      ]);
      expect(result.enriched).toBe(true);
    });

    it("falls back to OG scrape for non-project Devpost URLs", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        text: async () =>
          '<html><meta property="og:title" content="UB Hacking Fall 2025"></html>',
      });

      const result = await parseArtifact(
        "https://ub-hacking-fall-2025.devpost.com/project-gallery",
      );

      expect(result.type).toBe("devpost");
      expect(result.title).toBe("UB Hacking Fall 2025");
      expect(result.evidenceLinks).toBeUndefined();
    });

    it("keeps a fetch-failed Devpost project usable with a URL-derived title", async () => {
      mockFetch.mockRejectedValueOnce(new Error("network down"));

      const result = await parseArtifact(
        "https://devpost.com/software/campus-cart",
      );

      expect(result.type).toBe("devpost");
      expect(result.enriched).toBe(false);
      expect(result.sourceUrl).toBe("https://devpost.com/software/campus-cart");
      expect(result.title.length).toBeGreaterThan(0);
    });

    it("detects Twitter/X URLs", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        text: async () => "<html><title>Tweet</title></html>",
      });

      const result = await parseArtifact("https://twitter.com/user/status/123");

      expect(result.type).toBe("social");
    });

    it("detects x.com URLs", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        text: async () => "<html><title>Tweet</title></html>",
      });

      const result = await parseArtifact("https://x.com/user/status/123");

      expect(result.type).toBe("social");
    });

    it("detects LinkedIn URLs", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        text: async () => "<html><title>LinkedIn Post</title></html>",
      });

      const result = await parseArtifact("https://linkedin.com/in/user");

      expect(result.type).toBe("social");
    });

    it("detects Instagram URLs", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        text: async () => "<html><title>Instagram</title></html>",
      });

      const result = await parseArtifact("https://instagram.com/p/abc123");

      expect(result.type).toBe("social");
    });
  });

  describe("parseArtifact - OG tag extraction", () => {
    it("extracts og:title and og:description", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        text: async () => `
          <html>
            <head>
              <meta property="og:title" content="OG Title">
              <meta property="og:description" content="OG Description">
              <meta property="og:image" content="https://example.com/image.jpg">
            </head>
          </html>
        `,
      });

      const result = await parseArtifact("https://example.com/page");

      expect(result.title).toBe("OG Title");
      expect(result.description).toBe("OG Description");
      expect(result.imageUrl).toBe("https://example.com/image.jpg");
    });

    it("falls back to twitter: tags", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        text: async () => `
          <html>
            <head>
              <meta name="twitter:title" content="Twitter Title">
              <meta name="twitter:description" content="Twitter Desc">
            </head>
          </html>
        `,
      });

      const result = await parseArtifact("https://example.com/page");

      expect(result.title).toBe("Twitter Title");
      expect(result.description).toBe("Twitter Desc");
    });

    it("falls back to HTML title tag", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        text: async () => `
          <html>
            <head>
              <title>Page Title</title>
            </head>
          </html>
        `,
      });

      const result = await parseArtifact("https://example.com/page");

      expect(result.title).toBe("Page Title");
    });

    it("derives a readable label (not the raw URL) when no metadata found", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        text: async () => "<html></html>",
      });

      const result = await parseArtifact("https://example.com/page");

      // No longer the silent URL-as-title; a human-ish fallback + enriched flag.
      expect(result.title).toBe("page (example.com)");
      expect(result.enriched).toBe(false);
    });

    it("handles fetch failures gracefully", async () => {
      mockFetch.mockRejectedValueOnce(new Error("Network error"));

      const result = await parseArtifact("https://example.com/page");

      expect(result.type).toBe("url");
      expect(result.title).toBe("page (example.com)");
      expect(result.enriched).toBe(false);
      expect(result.description).toBe("");
    });

    it("handles non-200 responses gracefully", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
      });

      const result = await parseArtifact("https://example.com/not-found");

      expect(result.title).toBe("not found (example.com)");
      expect(result.enriched).toBe(false);
    });
  });

  describe("parseArtifact - GitHub API", () => {
    it("fetches repo metadata from GitHub API", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        text: async () =>
          JSON.stringify({
            name: "awesome-repo",
            description: "An awesome project",
            owner: {
              login: "developer",
              html_url: "https://github.com/developer",
            },
            stargazers_count: 500,
            forks_count: 50,
            language: "JavaScript",
            topics: ["web", "api"],
            default_branch: "main",
            private: false,
            pushed_at: "2024-06-15T10:00:00Z",
            html_url: "https://github.com/developer/awesome-repo",
          }),
      });

      const result = await parseArtifact(
        "https://github.com/developer/awesome-repo",
      );

      expect(result.type).toBe("github");
      expect(result.title).toBe("developer/awesome-repo");
      expect(result.description).toBe("An awesome project");
      expect(result.sourceUrl).toBe(
        "https://github.com/developer/awesome-repo",
      );
      expect(result.metadata).toEqual({
        owner: "developer",
        repo: "awesome-repo",
        stars: 500,
        forks: 50,
        language: "JavaScript",
        topics: ["web", "api"],
        defaultBranch: "main",
        isPrivate: false,
        pushedAt: "2024-06-15T10:00:00Z",
      });
    });

    it("falls back to OG scrape when GitHub API fails", async () => {
      mockFetch
        .mockResolvedValueOnce({
          ok: false,
          status: 404,
        })
        .mockResolvedValueOnce({
          ok: true,
          text: async () => `
            <html>
              <meta property="og:title" content="GitHub Repo">
              <meta property="og:description" content="Scraped description">
            </html>
          `,
        });

      const result = await parseArtifact(
        "https://github.com/user/private-repo",
      );

      expect(result.type).toBe("github");
      expect(result.title).toBe("GitHub Repo");
      expect(result.metadata?.stars).toBe(0);
    });

    it("handles GitHub URL without repo path", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        text: async () =>
          '<html><meta property="og:title" content="GitHub"></html>',
      });

      const result = await parseArtifact("https://github.com/");

      expect(result.type).toBe("github");
      expect(result.metadata).toBeUndefined();
    });

    it("handles GitHub URL with only owner", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        text: async () =>
          '<html><meta property="og:title" content="User Profile"></html>',
      });

      const result = await parseArtifact("https://github.com/someuser");

      expect(result.type).toBe("github");
      // Should fall back to OG scrape since no repo
      expect(result.metadata).toBeUndefined();
    });
  });

  describe("parseArtifact - edge cases", () => {
    it("trims whitespace from input", async () => {
      const result = await parseArtifact("  Some text with whitespace  ");

      expect(result.title).toBe("Some text with whitespace");
    });

    it("strips www. from hostname for type detection", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        text: async () =>
          JSON.stringify({
            name: "repo",
            description: "",
            owner: { login: "user" },
            stargazers_count: 0,
            forks_count: 0,
            language: null,
            topics: [],
            default_branch: "main",
            private: false,
            pushed_at: null,
          }),
      });

      const result = await parseArtifact("https://www.github.com/user/repo");

      expect(result.type).toBe("github");
    });

    it("preserves sourceUrl in result", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        text: async () => "<html><title>Test</title></html>",
      });

      const result = await parseArtifact("https://example.com/page?query=1");

      expect(result.sourceUrl).toBe("https://example.com/page?query=1");
    });
  });
});
