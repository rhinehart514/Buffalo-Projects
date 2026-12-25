import { describe, expect, it } from "vitest";

import { publicFetch } from "./picture";

/** A pretend resolver: listed names answer their address, the rest one public address. */
function resolver(names: Readonly<Record<string, string | null>>) {
  return async (hostname: string) => {
    const address = hostname in names ? names[hostname] : "93.184.215.14";
    return address ? [{ address, family: 4 }] : [];
  };
}

const png = (init: ResponseInit = {}) =>
  new Response(new Uint8Array([1, 2, 3]), {
    headers: { "Content-Type": "image/png" },
    ...init,
  });

describe("reading a public address", () => {
  it("reads an https address on a public name", async () => {
    const asked: string[] = [];
    const response = await publicFetch(
      "https://puckapi.dev/og.png",
      async (url) => {
        asked.push(String(url));
        return png();
      },
    );
    expect(response).toMatchObject({ status: 200 });
    expect(asked).toEqual(["https://puckapi.dev/og.png"]);
  });

  it("never asks an internal address, directly or by redirect", async () => {
    const asked: string[] = [];
    const fetcher = async (url: RequestInfo | URL) => {
      asked.push(String(url));
      return new Response(null, {
        status: 302,
        headers: { Location: "https://169.254.169.254/latest" },
      });
    };
    for (const address of [
      "https://127.0.0.1/a.png",
      "https://localhost/a.png",
      "https://db.internal/a.png",
      "http://puckapi.dev/a.png",
      "https://puckapi.dev:8443/a.png",
      null,
    ]) {
      expect(await publicFetch(address, fetcher)).toBeNull();
    }
    expect(asked).toEqual([]);
    expect(await publicFetch("https://puckapi.dev/og.png", fetcher)).toBeNull();
    expect(asked).toEqual(["https://puckapi.dev/og.png"]);
  });

  it("never asks a public name that resolves to an internal address", async () => {
    const asked: string[] = [];
    const fetcher = async (url: RequestInfo | URL) => {
      asked.push(String(url));
      return png();
    };
    for (const address of ["127.0.0.1", "10.0.0.5", "169.254.169.254"]) {
      const response = await publicFetch(
        "https://rebind.example.org/og.png",
        fetcher,
        resolver({ "rebind.example.org": address }),
      );
      expect(response).toBeNull();
    }
    expect(
      await publicFetch(
        "https://unresolvable.example.org/og.png",
        fetcher,
        resolver({ "unresolvable.example.org": null }),
      ),
    ).toBeNull();
    expect(
      await publicFetch(
        "https://public.example.org/og.png",
        fetcher,
        resolver({}),
      ),
    ).toMatchObject({ status: 200 });
    expect(asked).toEqual(["https://public.example.org/og.png"]);
  });

  it("checks the resolved address again after a redirect", async () => {
    const asked: string[] = [];
    const fetcher = async (url: RequestInfo | URL) => {
      asked.push(String(url));
      return String(url).includes("first.example.org")
        ? new Response(null, {
            status: 302,
            headers: { Location: "https://second.example.org/og.png" },
          })
        : png();
    };
    const response = await publicFetch(
      "https://first.example.org/og.png",
      fetcher,
      resolver({ "second.example.org": "192.168.1.10" }),
    );
    expect(response).toBeNull();
    expect(asked).toEqual(["https://first.example.org/og.png"]);
  });
});
