import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

import { describe, expect, it } from "vitest";

import {
  judge,
  pinnedFetch,
  pinnedRequest,
  privateAddress,
  readSite,
  type ProbePorts,
} from "./siteProbe";

function ports(
  answers: Record<string, () => Response>,
  addresses: Record<string, string[]> = {},
): ProbePorts & { asked: string[]; pinnedTo: string[] } {
  const asked: string[] = [];
  const pinnedTo: string[] = [];
  let now = 0;
  return {
    asked,
    pinnedTo,
    fetch: async (input, _init, address) => {
      const url = String(input);
      asked.push(url);
      pinnedTo.push(address);
      now += 200;
      const answer = answers[url];
      if (!answer) {
        throw new TypeError("fetch failed");
      }
      return answer();
    },
    resolve: async (hostname) => addresses[hostname] ?? ["93.184.216.34"],
    clock: () => now,
  };
}

describe("site probe", () => {
  it("never reaches this machine, private networks or cloud metadata", () => {
    for (const address of [
      "127.0.0.1",
      "10.2.3.4",
      "172.20.0.1",
      "192.168.1.1",
      "169.254.169.254",
      "100.64.0.1",
      "::1",
      "fd00::1",
      "fe80::1",
      "::ffff:10.0.0.1",
      // IPv4-mapped, -compatible and NAT64 spellings of loopback and metadata.
      "::ffff:7f00:1",
      "::ffff:a9fe:a9fe",
      "::ffff:0:a9fe:a9fe",
      "0:0:0:0:0:ffff:7f00:0001",
      "64:ff9b::a9fe:a9fe",
      "64:ff9b::169.254.169.254",
      "64:ff9b:1::1",
      "::7f00:1",
      "::127.0.0.1",
      "::",
      "2002:a9fe:a9fe::1",
      "2001:0:4136:e378::1",
      "fec0::1",
      "ff02::1",
      "fe80::1%en0",
    ]) {
      expect(privateAddress(address), address).toBe(true);
    }
    expect(privateAddress("::ffff:5db8:d822")).toBe(false);
    expect(privateAddress("2002:5db8:d822::1")).toBe(false);
    expect(privateAddress("93.184.216.34")).toBe(false);
    expect(privateAddress("2606:4700::1111")).toBe(false);
  });

  it("refuses a site that resolves privately, and a redirect that leads there", async () => {
    const inside = await readSite(
      "https://intranet.example.com/",
      ports({}, { "intranet.example.com": ["10.0.0.5"] }),
    );
    expect(inside.error).toBe("that address isn't public");
    const hop = ports({
      "https://shop.example.com/": () =>
        new Response(null, {
          status: 302,
          headers: { location: "http://169.254.169.254/latest" },
        }),
    });
    const redirected = await readSite("https://shop.example.com/", hop);
    expect(redirected.error).toBe("that address isn't public");
    expect(hop.asked).toEqual(["https://shop.example.com/"]);
    expect((await readSite("file:///etc/passwd", ports({}))).error).toBe(
      "only http and https are probed",
    );
  });

  it("judges answers, headers, a file listing and speed from one reading", async () => {
    const good = await readSite(
      "https://shop.example.com/",
      ports({
        "https://shop.example.com/": () =>
          new Response("<html><title>Shop</title></html>", {
            status: 200,
            headers: {
              "strict-transport-security": "max-age=63072000",
              "x-content-type-options": "nosniff",
              "content-security-policy": "default-src 'self'",
            },
          }),
      }),
    );
    expect(judge("answers", good)).toEqual({
      result: "pass",
      detail: "answers 200",
    });
    expect(judge("headers", good)).toEqual({
      result: "pass",
      detail: "all present",
    });
    expect(judge("listing", good).result).toBe("pass");
    expect(judge("speed", good)).toEqual({ result: "pass", detail: "0.2s" });

    const bare = await readSite(
      "https://old.example.com/",
      ports({
        "https://old.example.com/": () =>
          new Response("<html><head><title>Index of /</title></head></html>", {
            status: 200,
            headers: { "x-frame-options": "DENY" },
          }),
      }),
    );
    expect(judge("headers", bare)).toEqual({
      result: "warn",
      detail: "missing Strict-Transport-Security, X-Content-Type-Options",
    });
    expect(judge("listing", bare)).toEqual({
      result: "fail",
      detail: "the server lists its files",
    });
    const down = await readSite("https://down.example.com/", ports({}));
    expect(judge("answers", down)).toEqual({
      result: "fail",
      detail: "it didn't answer",
    });
  });

  it("refuses IP literals, ports and unparseable redirects, and fails rather than throws", async () => {
    expect(
      (await readSite("http://169.254.169.254/latest", ports({}))).error,
    ).toBe("that address isn't public");
    expect((await readSite("http://[::ffff:7f00:1]/", ports({}))).error).toBe(
      "that address isn't public",
    );
    expect(
      (await readSite("https://shop.example.com:8443/", ports({}))).error,
    ).toBe("that address isn't public");
    const resolvesInside = ports(
      {},
      { "rebind.example.com": ["93.184.216.34", "::ffff:a9fe:a9fe"] },
    );
    expect(
      (await readSite("https://rebind.example.com/", resolvesInside)).error,
    ).toBe("that address isn't public");
    expect(resolvesInside.asked).toEqual([]);
    for (const location of [
      "http://[::1",
      "http://10.0.0.1/",
      "http://a.example.com:22/",
    ]) {
      const hop = ports({
        "https://shop.example.com/": () =>
          new Response(null, { status: 302, headers: { location } }),
      });
      const reading = await readSite("https://shop.example.com/", hop);
      expect(reading.status, location).toBeNull();
      expect(reading.error, location).toMatch(/isn't public|doesn't parse/u);
      expect(judge("answers", reading).result).toBe("fail");
    }
  });

  it("connects to the address it checked, not whatever the name says next", async () => {
    const probe = ports(
      {
        "https://shop.example.com/": () => new Response("ok", { status: 200 }),
      },
      { "shop.example.com": ["93.184.216.34"] },
    );
    await readSite("https://shop.example.com/", probe);
    expect(probe.pinnedTo).toEqual(["93.184.216.34"]);

    await expect(
      pinnedFetch(
        new URL("http://shop.example.com/"),
        { headers: {}, signal: AbortSignal.timeout(1000) },
        "127.0.0.1",
      ),
    ).rejects.toThrow("not a public address");

    // The pinned connection reaches the given address even for a name that never resolves.
    const server = createServer((request, response) => {
      response.writeHead(200, { "x-host": request.headers.host ?? "" });
      response.end("pinned");
    });
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
    try {
      const { port } = server.address() as AddressInfo;
      const answer = await pinnedRequest(
        new URL(`http://nowhere.invalid:${port}/`),
        { headers: {}, signal: AbortSignal.timeout(2000) },
        "127.0.0.1",
      );
      expect(answer.status).toBe(200);
      expect(answer.headers.get("x-host")).toBe(`nowhere.invalid:${port}`);
      expect(await answer.text()).toBe("pinned");
    } finally {
      server.close();
    }
  });
});
