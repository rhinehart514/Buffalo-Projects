import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  checkAddress,
  checkableAddress,
  forgetAddressChecks,
  isPrivateAddress,
  pageSignals,
  readableUrl,
  type AddressCheckDeps,
} from "./addressCheck";

const NOW = new Date("2026-12-06T15:00:00.000Z");

const PAGE = `<!doctype html><html><head>
<title>Rust Belt Coffee &amp; Co</title>
<meta name="description" content="Small-batch coffee roasted on Niagara Street.">
<meta property="og:image" content="https://rustbelt.example/og.png">
</head><body><h1>Beans</h1><p>A bag is $18.00</p>
<a href="https://buy.stripe.com/test_abc">Buy a bag</a></body></html>`;

function html(body: string, init: ResponseInit = {}): Response {
  return new Response(body, {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8" },
    ...init,
  });
}

/** A small internet: each address answers what the map says. */
function deps(
  routes: Record<string, () => Response>,
  overrides: Partial<AddressCheckDeps> = {},
): AddressCheckDeps & { calls: string[] } {
  const calls: string[] = [];
  const fetcher: typeof fetch = async (input) => {
    const url = String(input);
    calls.push(url);
    const route = routes[url];
    if (!route) {
      return new Response("not found", { status: 404 });
    }
    return route();
  };
  return {
    calls,
    fetcher,
    resolve: async () => ["93.184.216.34"],
    certificateDaysLeft: async () => 61,
    now: () => NOW,
    ...overrides,
  };
}

beforeEach(() => {
  forgetAddressChecks();
});

describe("which addresses may be read", () => {
  it("refuses loopback, private, link-local and mapped private addresses", () => {
    for (const address of [
      "127.0.0.1",
      "10.2.3.4",
      "172.20.1.1",
      "192.168.0.10",
      "169.254.169.254",
      "100.64.0.1",
      "0.0.0.0",
      "::1",
      "fd00::1",
      "fe80::1",
      "::ffff:10.0.0.1",
      "not an ip",
    ]) {
      expect(isPrivateAddress(address), address).toBe(true);
    }
    expect(isPrivateAddress("93.184.216.34")).toBe(false);
    expect(isPrivateAddress("2606:2800:220:1:248:1893:25c8:1946")).toBe(false);
  });

  it("reads only http(s) on a public hostname, never an IP, port, login or internal name", () => {
    expect(readableUrl("https://example.com/a")?.href).toBe(
      "https://example.com/a",
    );
    for (const address of [
      "https://127.0.0.1/",
      "https://example.com:8080/",
      "https://user:pass@example.com/",
      "https://localhost/",
      "https://printer.local/",
      "https://metadata.google.internal/",
      "file:///etc/passwd",
      "ftp://example.com/",
    ]) {
      expect(readableUrl(address), address).toBeNull();
    }
  });

  it("turns what someone pastes into the address it stands for", () => {
    expect(checkableAddress("example.com")?.href).toBe("https://example.com/");
    // A package named the way people say it reads as its registry page.
    expect(checkableAddress("npm zod")?.href).toBe(
      "https://www.npmjs.com/package/zod",
    );
    expect(checkableAddress("npm:@scope/name")?.href).toBe(
      "https://www.npmjs.com/package/@scope/name",
    );
    expect(checkableAddress("pypi requests")?.href).toBe(
      "https://pypi.org/project/requests/",
    );
    expect(checkableAddress("http://example.com")?.href).toBe(
      "http://example.com/",
    );
    expect(
      checkableAddress("https://example.com/?utm_source=x#top")?.href,
    ).toBe("https://example.com/");
    expect(checkableAddress("")).toBeNull();
    expect(checkableAddress("not a site")).toBeNull();
  });
});

describe("what a page shows", () => {
  it("reads the title, description, picture, a price and a checkout host", () => {
    expect(pageSignals(PAGE)).toEqual({
      title: "Rust Belt Coffee & Co",
      description: "Small-batch coffee roasted on Niagara Street.",
      picture: true,
      checkout: ["buy.stripe.com"],
      price: "$18.00",
    });
  });

  it("reads a checkout host only when the whole host matches", () => {
    const page = `<a href="https://buy.stripe.com.attacker.example/fake">Pay</a>
<a href="https://shop.gumroad.com.evil.example/x">Buy</a>
<a href="https://maker.gumroad.com/l/zine">Zine</a>
<a href="https://buy.stripe.com">Stripe</a>`;
    expect(pageSignals(page).checkout).toEqual([
      "maker.gumroad.com",
      "buy.stripe.com",
    ]);
  });

  it("says nothing it did not see", () => {
    expect(pageSignals("<html><body>Always free, $0</body></html>")).toEqual({
      title: null,
      description: null,
      picture: false,
      checkout: [],
      price: null,
    });
  });
});

describe("checking an address", () => {
  it("puts a site that answers at Live, with each line's source and no advice", async () => {
    const world = deps({
      "https://rustbelt.example/": () => html(PAGE),
      "http://rustbelt.example/": () =>
        new Response(null, {
          status: 301,
          headers: { Location: "https://rustbelt.example/" },
        }),
      "https://rustbelt.example/sitemap.xml": () =>
        new Response("<urlset/>", { status: 200 }),
    });

    const result = await checkAddress("rustbelt.example", world);

    expect(result.status).toBe("checked");
    if (result.status !== "checked") {
      return;
    }
    const { check } = result;
    expect(check.name).toBe("Rust Belt Coffee & Co");
    expect(check.stage.word).toBe("Live");
    expect(check.stage.proof).toBe("answered just now");
    expect(check.stage.next?.line).toBe(
      "Used next: someone opening it, or a visitor count",
    );
    expect(check.lines.map((line) => line.text)).toEqual([
      expect.stringMatching(/^Answers 200 in \d+ ms$/),
      "Certificate good for 61 more days",
      "Titled “Rust Belt Coffee & Co”",
      "Takes payment through buy.stripe.com",
      "Has a sitemap for search engines",
    ]);
    expect(check.lines.every((line) => line.source.startsWith("http"))).toBe(
      true,
    );
    // A checkout link is a fact about the page, never proof of revenue.
    expect(check.stage.path.find((step) => step.word === "Paid")?.reached).toBe(
      false,
    );
  });

  it("leads with what's wrong, and calls a site that errors Building, not Live", async () => {
    const world = deps({
      "https://broken.example/": () => html("oops", { status: 503 }),
      "http://broken.example/": () => new Response("plain", { status: 200 }),
    });

    const result = await checkAddress("https://broken.example", world);

    expect(result.status).toBe("checked");
    if (result.status !== "checked") {
      return;
    }
    expect(result.check.stage.word).toBe("Building");
    expect(result.check.lines[0]).toMatchObject({
      tone: "problem",
      text: "Answers 503, so visitors see an error",
    });
    expect(result.check.lines.map((line) => line.text)).toContain(
      "http:// doesn’t send people on to https://",
    );
  });

  it("never sends a request to a name that resolves to a private address", async () => {
    const world = deps(
      { "https://sneaky.example/": () => html(PAGE) },
      { resolve: async () => ["169.254.169.254"] },
    );

    const result = await checkAddress("sneaky.example", world);

    expect(result).toMatchObject({ status: "refused", reason: "not-public" });
    expect(world.calls).toEqual([]);
  });

  it("stops at a redirect into a private network", async () => {
    const world = deps(
      {
        "https://hop.example/": () =>
          new Response(null, {
            status: 302,
            headers: { Location: "https://inside.example/admin" },
          }),
        "https://inside.example/admin": () => html("secret"),
      },
      {
        resolve: async (host) =>
          host === "inside.example" ? ["10.0.0.5"] : ["93.184.216.34"],
      },
    );

    const result = await checkAddress("hop.example", world);

    expect(world.calls).not.toContain("https://inside.example/admin");
    expect(result.status).toBe("checked");
    if (result.status !== "checked") {
      return;
    }
    expect(result.check.lines[0]?.text).toBe(
      "hop.example didn’t answer: inside.example isn’t a public address",
    );
  });

  it("reads a public GitHub repository, then the site it names", async () => {
    const world = deps({
      "https://api.github.com/repos/maker/roaster": () =>
        Response.json({
          full_name: "maker/roaster",
          html_url: "https://github.com/maker/roaster",
          description: "Roast logs",
          homepage: "rustbelt.example",
          pushed_at: "2026-12-05T20:00:00Z",
          private: false,
        }),
      "https://api.github.com/repos/maker/roaster/commits?since=2026-11-06T15:00:00.000Z&per_page=100":
        () =>
          Response.json([
            {
              sha: "abc1234",
              html_url: "https://github.com/maker/roaster/commit/abc1234",
              commit: {
                message: "Add the December blend\n\nlonger body",
                author: { date: "2026-12-05T20:00:00Z" },
              },
            },
            {
              sha: "def5678",
              html_url: "https://github.com/maker/roaster/commit/def5678",
              commit: {
                message: "Fix the roast timer",
                author: { date: "2026-12-01T12:00:00Z" },
              },
            },
          ]),
      "https://rustbelt.example/": () => html(PAGE),
    });

    const result = await checkAddress(
      "https://github.com/maker/roaster",
      world,
    );

    expect(result.status).toBe("checked");
    if (result.status !== "checked") {
      return;
    }
    const { check } = result;
    expect(check.name).toBe("roaster");
    expect(check.repository?.commits30d).toBe(2);
    expect(check.stage.word).toBe("Live");
    expect(check.lines.map((line) => line.text)).toEqual(
      expect.arrayContaining([
        "2 commits in the last 30 days",
        "Last commit 19 h ago: “Add the December blend”",
      ]),
    );
  });

  it("says the commit history is unknown when GitHub won't return it, never that it is empty", async () => {
    const world = deps({
      "https://api.github.com/repos/maker/busy": () =>
        Response.json({
          full_name: "maker/busy",
          html_url: "https://github.com/maker/busy",
          homepage: null,
          pushed_at: "2026-12-05T20:00:00Z",
          private: false,
        }),
      "https://api.github.com/repos/maker/busy/commits?since=2026-11-06T15:00:00.000Z&per_page=100":
        () => new Response("{}", { status: 403 }),
    });

    const result = await checkAddress("github.com/maker/busy", world);

    expect(result.status).toBe("checked");
    if (result.status !== "checked") {
      return;
    }
    const texts = result.check.lines.map((line) => line.text);
    expect(result.check.repository?.commits30d).toBeNull();
    expect(texts).toContain(
      "GitHub didn’t return the commit history just now, so recent commits aren’t known",
    );
    expect(texts).not.toContain("No commits in the last 30 days");
  });

  it("still says an empty repository has no commits", async () => {
    const world = deps({
      "https://api.github.com/repos/maker/empty": () =>
        Response.json({
          full_name: "maker/empty",
          html_url: "https://github.com/maker/empty",
          private: false,
        }),
      "https://api.github.com/repos/maker/empty/commits?since=2026-11-06T15:00:00.000Z&per_page=100":
        () => new Response("{}", { status: 409 }),
    });

    const result = await checkAddress("github.com/maker/empty", world);

    expect(result.status).toBe("checked");
    if (result.status !== "checked") {
      return;
    }
    expect(result.check.repository?.commits30d).toBe(0);
    expect(result.check.lines.map((line) => line.text)).toContain(
      "No commits in the last 30 days",
    );
  });

  it("says plainly when GitHub has no public repository there", async () => {
    const world = deps({
      "https://api.github.com/repos/maker/secret": () =>
        new Response("{}", { status: 404 }),
    });

    const result = await checkAddress("github.com/maker/secret", world);

    expect(result.status).toBe("checked");
    if (result.status !== "checked") {
      return;
    }
    expect(result.check.stage.word).toBe("Idea");
    expect(result.check.lines).toEqual([
      {
        tone: "problem",
        text: "GitHub shows no public repository here",
        source: "https://github.com/maker/secret",
      },
    ]);
  });

  it("reads an address once in ten minutes, however often it's asked", async () => {
    const world = deps({ "https://once.example/": () => html(PAGE) });

    await checkAddress("once.example", world);
    const first = world.calls.length;
    await checkAddress("https://once.example/", world);

    expect(world.calls.length).toBe(first);
  });

  it("keeps addresses apart that differ only in path case", async () => {
    const world = deps({
      "https://case.example/Project": () => html("<title>Upper</title>"),
      "https://case.example/project": () => html("<title>Lower</title>"),
    });

    const upper = await checkAddress("https://case.example/Project", world);
    const lower = await checkAddress("https://case.example/project", world);

    expect(upper.status === "checked" && upper.check.site?.title).toBe("Upper");
    expect(lower.status === "checked" && lower.check.site?.title).toBe("Lower");
  });

  it("refuses what isn't an address without reading anything", async () => {
    const world = deps({});
    expect(await checkAddress("hello there", world)).toMatchObject({
      status: "refused",
      reason: "unreadable",
    });
    expect(world.calls).toEqual([]);
  });
});

describe("connecting only to the address that was checked", () => {
  beforeEach(() => {
    forgetAddressChecks();
  });

  it("pins every hop to the public address its name resolved to, so DNS can't rebind in between", async () => {
    const pinnedFetch = vi.fn(async (url: string) =>
      url === "https://rustbelt.example/"
        ? html(PAGE)
        : new Response(null, {
            status: url.startsWith("http://") ? 301 : 404,
            headers: { Location: "https://rustbelt.example/" },
          }),
    );
    // Asked once per hop; a rebinding resolver would answer private later,
    // but nothing connects anywhere but the address checked for that hop.
    const resolve = vi.fn(async () => ["93.184.216.34"]);
    const result = await checkAddress("rustbelt.example", {
      resolve,
      certificateDaysLeft: async () => 60,
      now: () => NOW,
      pinnedFetch,
    });
    expect(result.status).toBe("checked");
    expect(pinnedFetch).toHaveBeenCalled();
    for (const [, init] of pinnedFetch.mock.calls) {
      expect(init).toMatchObject({
        redirect: "manual",
        resolvedAddress: { address: "93.184.216.34", family: 4 },
      });
    }
  });

  it("never connects when a hop's name resolves inside a private network", async () => {
    const pinnedFetch = vi.fn().mockResolvedValue(
      new Response(null, {
        status: 302,
        headers: { Location: "https://inside.example/" },
      }),
    );
    const resolve = vi.fn(async (host: string) =>
      host === "inside.example" ? ["10.0.0.5"] : ["93.184.216.34"],
    );
    const result = await checkAddress("rustbelt.example", {
      resolve,
      certificateDaysLeft: async () => 60,
      now: () => NOW,
      pinnedFetch,
    });
    expect(result.status).toBe("checked");
    const hosts = pinnedFetch.mock.calls.map(
      ([url]) => new URL(String(url)).hostname,
    );
    expect(hosts).not.toContain("inside.example");
  });
});

describe("pages on someone else's platform", () => {
  const CHANNEL = "UCabcdefghijklmnopqrstuv";
  const FEED = `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom">
<title>Niagara Builds</title>
<entry><id>yt:video:1</id><title>Welding a bike frame</title><published>2026-12-01T12:00:00+00:00</published><link rel="alternate" href="https://www.youtube.com/watch?v=1"/></entry>
<entry><id>yt:video:2</id><title>Shop tour</title><published>2026-11-10T12:00:00+00:00</published><link rel="alternate" href="https://www.youtube.com/watch?v=2"/></entry>
</feed>`;

  it("reads a YouTube channel from its own feed, not youtube.com's certificate or sitemap", async () => {
    const channel = "https://www.youtube.com/@niagarabuilds";
    const d = deps({
      [channel]: () =>
        html(
          `<html><head><title>Niagara Builds - YouTube</title></head><body>"externalId":"${CHANNEL}"</body></html>`,
        ),
      [`https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL}`]: () =>
        new Response(FEED, {
          headers: { "Content-Type": "application/atom+xml" },
        }),
    });
    const result = await checkAddress(channel, d);
    expect(result.status).toBe("checked");
    if (result.status !== "checked") {
      return;
    }
    const texts = result.check.lines.map((line) => line.text);
    expect(
      texts.some(
        (t) => t.includes("Welding a bike frame") && t.includes("2026-12-01"),
      ),
    ).toBe(true);
    expect(texts.some((t) => /certificate|sitemap/i.test(t))).toBe(false);
    expect(d.calls.some((url) => url.endsWith("/sitemap.xml"))).toBe(false);
    expect(result.check.stage.word).toBe("Live");
  });

  it("names a package by its own name and says where it was read, when its page is behind a bot wall", async () => {
    const d = deps({
      "https://www.npmjs.com/package/kiln": () =>
        new Response("blocked", { status: 403 }),
      "https://registry.npmjs.org/kiln": () =>
        Response.json({
          name: "kiln",
          description: "A small tool",
          "dist-tags": { latest: "1.1.0" },
          time: {
            created: "2025-01-01T00:00:00.000Z",
            modified: "2026-12-01T00:00:00.000Z",
            "1.0.0": "2025-06-01T00:00:00.000Z",
            "1.1.0": "2026-12-01T00:00:00.000Z",
          },
        }),
      "https://api.npmjs.org/downloads/point/last-week/kiln": () =>
        Response.json({ downloads: 1200 }),
    });
    const result = await checkAddress("npm kiln", d);
    if (result.status !== "checked") {
      throw new Error("expected a check");
    }
    expect(result.check.name).toBe("kiln");
    expect(result.check.stage.proof).toBe(
      "published on npm, latest 2026-12-01",
    );
    expect(result.check.stage.line).toBe(
      "Live · published on npm, latest 2026-12-01",
    );
    const texts = result.check.lines.map((line) => line.text);
    expect(texts.some((t) => /wall/u.test(t))).toBe(false);
    expect(texts.some((t) => t.includes("1.1.0"))).toBe(true);
  });

  it("says a sign-in wall is a sign-in wall instead of reporting its title as the page", async () => {
    const profile = "https://www.instagram.com/buffalomakers";
    const d = deps({
      [profile]: () =>
        html("<html><head><title>Login • Instagram</title></head></html>"),
    });
    const result = await checkAddress(profile, d);
    if (result.status !== "checked") {
      throw new Error("expected a check");
    }
    const texts = result.check.lines.map((line) => line.text);
    expect(texts.some((t) => t.includes("sign-in page"))).toBe(true);
    expect(texts.some((t) => /Titled|certificate|sitemap/i.test(t))).toBe(
      false,
    );
  });
});
