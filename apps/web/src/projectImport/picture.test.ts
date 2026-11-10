import { describe, expect, it } from "vitest";

import { pictureFromHtml } from "./github";
import { atLevel, sharingOf } from "./model";
import { pictureResponse } from "./picture";

const png = (init: ResponseInit = {}) =>
  new Response(new Uint8Array([1, 2, 3]), {
    headers: { "Content-Type": "image/png" },
    ...init,
  });

describe("a project's picture", () => {
  it("is the og:image its page names, made absolute, https only", () => {
    const page = "https://puckapi.dev/";
    expect(
      pictureFromHtml(
        '<meta property="og:image" content="/og.png?a=1&amp;b=2">',
        page,
      ),
    ).toBe("https://puckapi.dev/og.png?a=1&b=2");
    expect(
      pictureFromHtml(
        '<meta name="twitter:image" content="https://cdn.puckapi.dev/t.png">',
        page,
      ),
    ).toBe("https://cdn.puckapi.dev/t.png");
    expect(
      pictureFromHtml(
        '<meta property="og:image" content="http://puckapi.dev/og.png">',
        page,
      ),
    ).toBeNull();
    expect(pictureFromHtml("<title>No picture</title>", page)).toBeNull();
  });

  it("is served from our origin when the address is public and an image", async () => {
    const asked: string[] = [];
    const response = await pictureResponse(
      "https://puckapi.dev/og.png",
      async (url) => {
        asked.push(String(url));
        return png();
      },
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/png");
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
      expect((await pictureResponse(address, fetcher)).status).toBe(404);
    }
    expect(asked).toEqual([]);
    expect(
      (await pictureResponse("https://puckapi.dev/og.png", fetcher)).status,
    ).toBe(404);
    expect(asked).toEqual(["https://puckapi.dev/og.png"]);
  });

  it("refuses what is not an image", async () => {
    const response = await pictureResponse(
      "https://puckapi.dev/og.png",
      async () =>
        new Response("<html>", { headers: { "Content-Type": "text/html" } }),
    );
    expect(response.status).toBe(404);
  });
});

describe("how far a project is let out", () => {
  it("reads the old public flag until a level is chosen", () => {
    expect(sharingOf({ show: true })).toBe("private");
    expect(sharingOf({ show: true, public: true })).toBe("public");
    expect(sharingOf({ show: true, public: true, sharing: "team" })).toBe(
      "team",
    );
  });

  it("keeps the public flag true to the level", () => {
    expect(atLevel({ show: true, public: true }, "link")).toEqual({
      show: true,
      public: false,
      sharing: "link",
    });
    expect(atLevel({ show: true }, "public").public).toBe(true);
  });
});
