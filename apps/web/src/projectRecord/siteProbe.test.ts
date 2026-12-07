import { describe, expect, it } from "vitest";

import { judge, privateAddress, readSite, type ProbePorts } from "./siteProbe";

function ports(
  answers: Record<string, () => Response>,
  addresses: Record<string, string[]> = {},
): ProbePorts & { asked: string[] } {
  const asked: string[] = [];
  let now = 0;
  return {
    asked,
    fetch: async (input) => {
      const url = String(input);
      asked.push(url);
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
    ]) {
      expect(privateAddress(address)).toBe(true);
    }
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
});
